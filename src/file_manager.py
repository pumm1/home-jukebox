import json

from file_helper import list_dirs, make_path, is_dir, is_not_hidden_file, is_audio_file, generate_track_paths, tracks_list
from audio_dao import AudioDB, TrackRes, ArtistRes
from api_manager import get_release, get_artist_info_by_mbid

from urllib.parse import urlparse
from pathlib import PurePosixPath

MUSIC_DIR = "Music"

track_path_cache: dict[int, str] = {}

def track_path_by_id(audio_db: AudioDB, track_id: int):
    path = None
    path = track_path_cache.get(track_id)

    if path is not None:
        print(f'Cache hit for track [track_id = {track_id}]')
        return path
    row = audio_db.track_by_id(track_id)
    if row is not None:
        path = row['path']
        print(f'Track path fetched [track_id = {track_id}, path = {path}]')
        track_path_cache[track_id] = path

    return path

def search_tracks(audio_db: AudioDB, query: str | None):
    if query is None:
        query = ''
    rows = audio_db.search_tracks(query)

    return [
        TrackRes(
            id=row["track_id"],
            title=row["track_title"],
            artist_id=row["artist_id"],
            artist_name=row["artist_name"],
            album_id=row["album_id"],
            album_name=row["album_name"],
        ).as_json()
        for row in rows
    ]

# require_settings; True/False for mbid existing; None = don't care about mbid
def search_artists(audio_db: AudioDB, query: str | None, has_mbid: bool | None):
    if query is None:
        query = ''
    rows = audio_db.list_artists(has_mbid, query)
    return [
        row.as_json()
        for row in rows
    ]

def find_artist_relation(relation: str, relations: list):
    res = None
    for rel in relations:
        if rel['type'] == relation:
            res = rel['url']['resource']
            break
    return res

def find_multiple_artist_relations(relation: str, relations: list):
    res = []
    for rel in relations:
        if rel['type'] == relation:
            item = rel['url']['resource']
            res.append(item)
    return res

def update_artist(audio_db: AudioDB, artist_id: int, mbid: str):
    artist_data = get_artist_info_by_mbid(mbid)
    relations = artist_data.get('relations', [])
    streaming_urls = find_multiple_artist_relations('free streaming', relations)

    audio_db.set_artist_metadata(
        artist_id,
        mbid,
        official=find_artist_relation('official homepage', relations),
        spotify=next((url for url in streaming_urls if "spotify" in url), None),
        youtube=find_artist_relation('youtube', relations),
        country=artist_data.get('country'),
        disambiguation=artist_data.get('disambiguation'),
        name=artist_data.get('name'),
    )

def set_album_release_id_and_fetch_data(
    audio_db: AudioDB,
    album_id: int,
    release_id: str,
):
    release_data, image_url, image_data = get_release(release_id)

    image_name = PurePosixPath(urlparse(image_url).path).name if image_url else None

    data_text = json.dumps(release_data)

    audio_db.set_album_release_id(
        album_id,
        release_id,
        data_text,
        image_name,
        image_data,
    )


# TODO: pagination to all searches later
def search_albums(audio_db: AudioDB, query: str | None):
    if query is None:
        query = ''
    albums = audio_db.search_albums(query)

    return albums

def get_album_by_id(audio_db: AudioDB, album_id):
    album = audio_db.get_album(album_id)

    return album

def list_album_tracks(audio_db: AudioDB, album_id: int):
    rows = audio_db.album_tracks(album_id)

    return [
        TrackRes(
            id=row["track_id"],
            title=row["track_title"],
            artist_id=row["artist_id"],
            artist_name=row["artist_name"],
            album_id=row["album_id"],
            album_name=row["album_name"],
        ).as_json()
        for row in rows
    ]

def fetch_album_image_by_release_id(audio_db: AudioDB, release_id: str):
    row = audio_db.album_img_by_release_id(release_id)

    return row


def get_track_by_id(audio_db: AudioDB, track_id: int):
    row = audio_db.track_by_id(track_id)

    if row is not None:
        track = TrackRes(
            id=row["track_id"],
            title=row["track_title"],
            artist_id=row["artist_id"],
            artist_name=row["artist_name"],
            album_id=row["album_id"],
            album_name=row["album_name"],
        )

        return track.as_json()
    return None



def get_or_add_artist(audio_db: AudioDB, name: str) -> int:
    row = audio_db.get_artist_by_name(name)
    if row is not None:
        return row["id"]

    print(f"*** Adding new artist [artist = {name}]")
    return audio_db.add_artist(name)

def get_or_add_album(audio_db: AudioDB, artist_id: int, title: str) -> int:
    row = audio_db.get_album_by_artist_and_album_name(artist_id, title)
    if row is not None:
        return row["id"]

    print(f"*** Adding new album [album = {title}]")
    return audio_db.add_album(artist_id, title)

def visible_dirs(parent_dir: str) -> list[str]:
    return [
        name for name in list_dirs(parent_dir)
        if is_not_hidden_file(name) and is_dir(make_path(parent_dir, name))
    ]

def add_tracks_in_dir(audio_db: AudioDB, artist_id: int, album_id: int | None, directory: str) -> set[str]:
    audio_files = [name for name in list_dirs(directory) if is_audio_file(name)]
    track_paths = generate_track_paths(directory, audio_files)
    audio_db.add_tracks(tracks_list(artist_id, album_id, track_paths))

    return {path for _, path in track_paths}

def scan_artist(audio_db: AudioDB, artist: str, artist_dir: str) -> set[str]:
    artist_id = get_or_add_artist(audio_db, artist)
    found_paths = add_tracks_in_dir(audio_db, artist_id, None, artist_dir)

    for album in visible_dirs(artist_dir):
        album_id = get_or_add_album(audio_db, artist_id, album)
        found_paths |= add_tracks_in_dir(audio_db, artist_id, album_id, make_path(artist_dir, album))

    return found_paths

def scan_files(audio_db: AudioDB, source_dirs: list[str]):
    for source_dir in source_dirs:
        music_dir = make_path(source_dir, MUSIC_DIR)

        # A missing folder may just be an unplugged drive, so its tracks must stay in the library
        if not is_dir(music_dir):
            print(f"Skipping source without a {MUSIC_DIR} folder: {source_dir}")
            continue

        found_paths: set[str] = set()
        for artist in visible_dirs(music_dir):
            found_paths |= scan_artist(audio_db, artist, make_path(music_dir, artist))

        audio_db.remove_missing_tracks(music_dir, found_paths)

    audio_db.remove_empty_albums_and_artists()
    track_path_cache.clear()
