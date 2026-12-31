import sqlite3
from collections.abc import Callable
from contextlib import closing, contextmanager

from file_helper import is_inside

ARTISTS_TABLE = "artists"
ALBUMS_TABLE = "albums"
TRACKS_TABLE = "tracks"
ARTISTS_META_TABLE = "artist_metas"
RELEASE_META_TABLE = "release_metas"
QUEUE_TABLE = "queue_items"

# == for classes == #
ID_PARAM = 'id'
TITLE_PARAM = 'title'
NAME_PARAM = 'name'
ARTIST_NAME_PARAM = 'artist_name'
ALBUM_NAME_PARAM = 'album_name'
ALBUMS_PARAM = 'albums'
ARTIST_ID_PARAM = 'artist_id'
ALBUM_ID_PARAM = 'album_id'
MBID_PARAM = 'mbid'
YOUTUBE_PARAM = 'youtube'
SPOTIFY_PARAM = 'spotify'
OFFICIAL_PARAM = 'official'
COUNTRY_PARAM = 'country'
DISAMBIGUATION_PARAM = 'disambiguation'
MB_RELEASE_ID_PARAM = 'mb_release_id'

class TrackRes:
    def __init__(
        self,
        id: int,
        title: str,
        artist_id: int | None,
        artist_name: str | None,
        album_id: int | None,
        album_name: str | None,
    ):
        self.id = id
        self.title = title
        self.artist_id = artist_id
        self.artist_name = artist_name
        self.album_id = album_id
        self.album_name = album_name

    def as_json(self):
        return {
            ID_PARAM: self.id,
            TITLE_PARAM: self.title,
            ARTIST_ID_PARAM: self.artist_id,
            ARTIST_NAME_PARAM: self.artist_name,
            ALBUM_ID_PARAM: self.album_id,
            ALBUM_NAME_PARAM: self.album_name,
        }


class AlbumRes:
    def __init__(self, id: int, title: str, artist_id: int, artist_name: str, mb_release_id: str | None):
        self.id = id
        self.title = title
        self.artist_id = artist_id
        self.artist_name = artist_name
        self.mb_release_id = mb_release_id

    def as_json(self):
        return {
            ID_PARAM: self.id,
            TITLE_PARAM: self.title,
            ARTIST_ID_PARAM: self.artist_id,
            ARTIST_NAME_PARAM: self.artist_name,
            MB_RELEASE_ID_PARAM: self.mb_release_id
        }


class ArtistRes:
    def __init__(
            self,
            id: int,
            name: str,
            mbid: str | None,
            country: str | None,
            spotify: str | None,
            youtube: str | None,
            official: str | None,
            disambiguation: str | None,
            albums: list[AlbumRes]
    ):
        self.id = id
        self.name = name
        self.mbid = mbid
        self.country = country
        self.youtube = youtube
        self.spotify = spotify
        self.official = official
        self.disambiguation = disambiguation
        self.albums = albums

    def as_json(self):
        albums_json = [
            album.as_json()
            for album in self.albums
        ]
        return {
            ID_PARAM: self.id,
            NAME_PARAM: self.name,
            MBID_PARAM: self.mbid,
            OFFICIAL_PARAM: self.official,
            YOUTUBE_PARAM: self.youtube,
            SPOTIFY_PARAM: self.spotify,
            DISAMBIGUATION_PARAM: self.disambiguation,
            COUNTRY_PARAM: self.country,
            ALBUMS_PARAM: albums_json
        }

def build_album(row):
    artist_id = row["artist_id"]
    album = AlbumRes(
        id=row["album_id"],
        title=row["title"],
        artist_id=artist_id,
        artist_name=row["artist_name"],
        mb_release_id=row["mb_release_id"]
    )

    return album

class AudioDB:
    def __init__(self, db_name: str):
        self.db_name = db_name

    @contextmanager
    def _connect(self):
        # "with conn" only ends the transaction, it doesn't close the connection
        with closing(sqlite3.connect(self.db_name)) as conn:
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA foreign_keys = ON")
            with conn:
                yield conn

    def init_db(self):
        print(f"INITIALIZING DB...")
        with self._connect() as conn:
            conn.executescript(
                f"""
                CREATE TABLE IF NOT EXISTS {ARTISTS_TABLE} (
                    id INTEGER PRIMARY KEY,
                    name TEXT NOT NULL UNIQUE,
                    mbid TEXT
                );
    
                CREATE TABLE IF NOT EXISTS {ALBUMS_TABLE} (
                    id INTEGER PRIMARY KEY,
                    title TEXT NOT NULL,
                    artist_id INTEGER NOT NULL,
                    mb_release_group_id TEXT,
                    mb_release_id TEXT,
    
                    FOREIGN KEY (artist_id)
                        REFERENCES {ARTISTS_TABLE}(id)
                );
    
                CREATE TABLE IF NOT EXISTS {TRACKS_TABLE} (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    artist_id INTEGER,
                    album_id INTEGER,
                    title TEXT NOT NULL,
                    path TEXT NOT NULL UNIQUE,
                    FOREIGN KEY (artist_id) REFERENCES artists(id),
                    FOREIGN KEY (album_id) REFERENCES albums(id)
                );
                
                CREATE TABLE IF NOT EXISTS {ARTISTS_META_TABLE} (
                    artist_id INTEGER NOT NULL,
                    spotify TEXT,
                    youtube TEXT,
                    official TEXT,
                    country TEXT,
                    disambiguation TEXT,
                    name TEXT,
                    FOREIGN KEY (artist_id) REFERENCES artists(id)
                );
                
                CREATE TABLE IF NOT EXISTS {RELEASE_META_TABLE} (
                    mb_release_id TEXT PRIMARY KEY,
                    data TEXT NOT NULL,
                    image_name TEXT,
                    image_data BLOB
                );
    
                CREATE TABLE IF NOT EXISTS {QUEUE_TABLE} (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    track_id INTEGER NOT NULL,
                    position REAL NOT NULL,
                    added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (track_id) REFERENCES {TRACKS_TABLE}(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_track_title
                    ON {TRACKS_TABLE}(title);
    
                CREATE INDEX IF NOT EXISTS idx_track_path
                    ON {TRACKS_TABLE}(path);
    
                CREATE INDEX IF NOT EXISTS idx_track_artist
                    ON {TRACKS_TABLE}(artist_id);
    
                CREATE INDEX IF NOT EXISTS idx_track_album
                    ON {TRACKS_TABLE}(album_id);
                """
            )

            conn.commit()
        print(f"*** DB INITIALIZED ***")

    def add_artist(self, name: str):
        with self._connect() as conn:
            cur = conn.execute(
                f"""
                    INSERT INTO {ARTISTS_TABLE} (name)
                    VALUES (?)
                    """,
                (name,)
            )

            conn.commit()

            return cur.lastrowid

    def add_album(self, artist_id: int, title: str):
        with self._connect() as conn:
            cur = conn.execute(
                f"""
                    INSERT INTO {ALBUMS_TABLE} (artist_id, title) VALUES (?, ?)
                    """, [artist_id, title]
            )
            conn.commit()

            return cur.lastrowid

    def track_by_id(self, track_id):
        with self._connect() as conn:
            cur = conn.execute(
                f"""
                SELECT 
                    t.id AS track_id,
                    t.title AS track_title,
                    t.artist_id,
                    t.album_id,
                    t.path,
                    al.title AS album_name,
                    ar.name AS artist_name
                FROM {TRACKS_TABLE} t
                LEFT JOIN {ALBUMS_TABLE} al
                    ON t.album_id = al.id
                LEFT JOIN {ARTISTS_TABLE} ar
                    ON t.artist_id = ar.id
                WHERE
                    t.id = ?
                """, (track_id,)
            )

            return cur.fetchone()


    def get_album(self, album_id: int):
        with self._connect() as conn:
            cur = conn.execute(
                f"""
                SELECT
                    a.id AS album_id,
                    a.title,
                    a.artist_id,
                    a.mb_release_id,
                    ar.name AS artist_name,
                    ar.mbid
                FROM {ALBUMS_TABLE} a
                JOIN {ARTISTS_TABLE} ar
                    ON a.artist_id = ar.id
                WHERE 
                    a.id = ?
                """, (album_id, )
            )

            row = cur.fetchone()
            if row is not None:
                album = build_album(row)
                return album.as_json()

            return None


    def search_albums(self, query: str):
        search = f"%{query}%"
        with self._connect() as conn:
            cur = conn.execute(
                f"""
                SELECT
                    a.id AS album_id,
                    a.title,
                    a.artist_id,
                    a.mb_release_id,
                    ar.name AS artist_name,
                    ar.mbid
                FROM {ALBUMS_TABLE} a
                JOIN {ARTISTS_TABLE} ar
                    ON a.artist_id = ar.id
                WHERE 
                    a.title LIKE ?
                OR
                    ar.name LIKE ? 
                """, (search, search)
            )

            albums = []
            for row in cur.fetchall():
                a = build_album(row)
                albums.append(a.as_json())

            return albums

    def album_tracks(self, album_id: int):
        with self._connect() as conn:
            cur = conn.execute(
                f"""
                        SELECT 
                            t.id AS track_id,
                            t.title AS track_title,
                            t.artist_id,
                            t.album_id,
                            al.title AS album_name,
                            ar.name AS artist_name
                        FROM {TRACKS_TABLE} t
                        LEFT JOIN {ALBUMS_TABLE} al
                            ON t.album_id = al.id
                        LEFT JOIN {ARTISTS_TABLE} ar
                            ON t.artist_id = ar.id
                        WHERE
                            al.id = ?
                        ORDER BY t.path
                        """,
                (album_id,)
            )

            return cur.fetchall()


    def search_tracks(self, query: str):
        search = f"%{query}%"

        with self._connect() as conn:
            cur = conn.execute(
                f"""
                SELECT 
                    t.id AS track_id,
                    t.title AS track_title,
                    t.artist_id,
                    t.album_id,
                    al.title AS album_name,
                    ar.name AS artist_name
                FROM {TRACKS_TABLE} t
                LEFT JOIN {ALBUMS_TABLE} al
                    ON t.album_id = al.id
                LEFT JOIN {ARTISTS_TABLE} ar
                    ON t.artist_id = ar.id
                WHERE
                    t.title LIKE ?
                    OR al.title LIKE ?
                    OR ar.name LIKE ?
                """,
                (search, search, search)
            )

            return cur.fetchall()

    def list_artists(self, has_mbid, query):
        q = f"%{query}%"

        with self._connect() as conn:
            cur = conn.execute(
                f"""
                SELECT
                    a.id AS artist_id,
                    a.name AS artist_name,
                    a.mbid,
                    am.country,
                    am.youtube,
                    am.official,
                    am.spotify,
                    am.disambiguation,
                    al.id AS album_id,
                    al.title AS album_title,
                    al.mb_release_id
                FROM {ARTISTS_TABLE} a
                LEFT JOIN {ALBUMS_TABLE} al
                    ON a.id = al.artist_id
                LEFT JOIN {ARTISTS_META_TABLE} am
                    ON a.id = am.artist_id
                WHERE
                    a.name LIKE :query
                    AND 
                    (
                        :has_mbid IS NULL
                        OR (:has_mbid = TRUE AND a.mbid IS NOT NULL)
                        OR (:has_mbid = FALSE AND a.mbid IS NULL)
                    )
                ORDER BY a.name, al.title
                """,
                { "has_mbid": has_mbid, "query": q }
            )

            artists = {}

            for row in cur.fetchall():
                artist_id = row["artist_id"]

                if artist_id not in artists:
                    artists[artist_id] = ArtistRes(
                        id=artist_id,
                        name=row["artist_name"],
                        mbid=row["mbid"],
                        country=row['country'],
                        disambiguation=row['disambiguation'],
                        official=row['official'],
                        youtube=row['youtube'],
                        spotify=row['spotify'],
                        albums=[]
                    )

                if row["album_id"] is not None:
                    artists[artist_id].albums.append(
                        AlbumRes(
                            id=row["album_id"],
                            title=row["album_title"],
                            artist_id=artist_id,
                            artist_name=row["artist_name"],
                            mb_release_id=row["mb_release_id"]
                        )
                    )

            return list(artists.values())

    def set_artist_metadata(
            self,
            artist_id: int,
            mbid: str,
            official: str | None,
            spotify: str | None,
            youtube: str | None,
            country: str | None,
            disambiguation: str | None,
            name: str | None
    ):
        with self._connect() as conn:
            conn.execute(
                f"UPDATE {ARTISTS_TABLE} SET mbid = ? WHERE id = ?",
                (mbid, artist_id),
            )
            conn.execute(
                f"DELETE FROM {ARTISTS_META_TABLE} WHERE artist_id = ?",
                (artist_id,),
            )
            conn.execute(
                f"""
                INSERT INTO {ARTISTS_META_TABLE}
                (artist_id, official, spotify, youtube, country, disambiguation, name)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (artist_id, official, spotify, youtube, country, disambiguation, name),
            )

            conn.commit()

    def set_album_release_id(
            self,
            album_id: int,
            release_id: str,
            data: str,
            image_name: str | None,
            image_data: bytes | None,
    ):
        with self._connect() as conn:
            conn.execute(
                f"""
                UPDATE {ALBUMS_TABLE}
                SET mb_release_id = ?
                WHERE id = ?
                """,
                (release_id, album_id),
            )

            conn.execute(
                f"""
                INSERT OR REPLACE INTO {RELEASE_META_TABLE}
                (mb_release_id, data, image_name, image_data)
                VALUES (?, ?, ?, ?)
                """,
                (release_id, data, image_name, image_data),
            )

            conn.commit()


    def get_artist_by_name(self, artist: str):
        with self._connect() as conn:
            cur = conn.execute(
                f"""
                SELECT id, name
                FROM {ARTISTS_TABLE}
                WHERE name = ?
                """,
                (artist,)
            )

            return cur.fetchone()

    def album_img_by_release_id(self, release_id: str):
        with self._connect() as conn:
            cur = conn.execute(
                f"""
                        SELECT
                            image_name,
                            image_data as data
                        FROM {RELEASE_META_TABLE}
                            WHERE mb_release_id = ?
                        """,
                (release_id,)
            )

            return cur.fetchone()

    def get_album_by_artist_and_album_name(self, artist_id: int, title: str):
        with self._connect() as conn:
            cur = conn.execute(
                f"""
                    SELECT id, title 
                    FROM {ALBUMS_TABLE}
                    WHERE artist_id = ? AND title = ?
                """,
                (artist_id, title,)
            )

            return cur.fetchone()

    def add_tracks(
        self,
        tracks: list[tuple[int, int | None, str, str]]
    ):
        with self._connect() as conn:
            conn.executemany(
                f"""
                INSERT OR IGNORE INTO {TRACKS_TABLE}
                    (artist_id, album_id, title, path)
                VALUES (?, ?, ?, ?)
                """,
                tracks
            )
            conn.commit()

    def queue_items(self):
        with self._connect() as conn:
            cur = conn.execute(
                f"""
                SELECT
                    q.id AS queue_item_id,
                    q.position,
                    t.id AS track_id,
                    t.title AS track_title,
                    t.artist_id,
                    t.album_id,
                    al.title AS album_name,
                    ar.name AS artist_name
                FROM {QUEUE_TABLE} q
                JOIN {TRACKS_TABLE} t
                    ON q.track_id = t.id
                LEFT JOIN {ALBUMS_TABLE} al
                    ON t.album_id = al.id
                LEFT JOIN {ARTISTS_TABLE} ar
                    ON t.artist_id = ar.id
                ORDER BY q.position
                """
            )

            return cur.fetchall()

    def add_to_queue(self, track_id: int):
        with self._connect() as conn:
            cur = conn.execute(
                f"INSERT INTO {QUEUE_TABLE} (track_id, position) VALUES (?, 0)",
                (track_id,)
            )
            # Devices remember the last position they played, so positions must keep growing even after
            # the queue is cleared. Ids are never reused, which makes them safe to use as positions
            conn.execute(
                f"UPDATE {QUEUE_TABLE} SET position = id WHERE id = ?",
                (cur.lastrowid,)
            )
            conn.commit()

    def remove_from_queue(self, queue_item_id: int):
        with self._connect() as conn:
            conn.execute(f"DELETE FROM {QUEUE_TABLE} WHERE id = ?", (queue_item_id,))
            conn.commit()

    def clear_queue(self):
        with self._connect() as conn:
            conn.execute(f"DELETE FROM {QUEUE_TABLE}")
            conn.commit()

    def update_track_title(self, track_id: int, title: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                f"UPDATE {TRACKS_TABLE} SET title = ? WHERE id = ?",
                (title, track_id),
            )
            conn.commit()

            return cur.rowcount > 0

    def remove_missing_tracks(self, directory: str, existing_paths: set[str]):
        self._remove_tracks(lambda path: is_inside(path, directory) and path not in existing_paths)

    def remove_tracks_outside(self, directories: list[str]):
        self._remove_tracks(lambda path: not any(is_inside(path, directory) for directory in directories))

    def _remove_tracks(self, should_remove: Callable[[str], bool]):
        with self._connect() as conn:
            rows = conn.execute(f"SELECT id, path FROM {TRACKS_TABLE}").fetchall()
            removed_ids = [(row["id"],) for row in rows if should_remove(row["path"])]
            conn.executemany(f"DELETE FROM {TRACKS_TABLE} WHERE id = ?", removed_ids)
            conn.commit()

        print(f"*** Removed {len(removed_ids)} tracks ***")

    # Entries with a MusicBrainz ID are kept, because the IDs were entered by hand
    def remove_empty_albums_and_artists(self):
        with self._connect() as conn:
            conn.executescript(
                f"""
                BEGIN;

                DELETE FROM {ALBUMS_TABLE}
                WHERE mb_release_id IS NULL
                    AND NOT EXISTS (SELECT 1 FROM {TRACKS_TABLE} t WHERE t.album_id = {ALBUMS_TABLE}.id);

                DELETE FROM {ARTISTS_TABLE}
                WHERE mbid IS NULL
                    AND NOT EXISTS (SELECT 1 FROM {TRACKS_TABLE} t WHERE t.artist_id = {ARTISTS_TABLE}.id)
                    AND NOT EXISTS (SELECT 1 FROM {ALBUMS_TABLE} al WHERE al.artist_id = {ARTISTS_TABLE}.id)
                    AND NOT EXISTS (SELECT 1 FROM {ARTISTS_META_TABLE} am WHERE am.artist_id = {ARTISTS_TABLE}.id);

                COMMIT;
                """
            )
