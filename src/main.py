import json
from pathlib import PureWindowsPath, Path

from fastapi import Depends, FastAPI, HTTPException, status, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from typing import Annotated

from starlette.responses import StreamingResponse, FileResponse, JSONResponse, Response
import os
import secrets
import socket
import threading

from pydantic import BaseModel
from requests import RequestException

from audio_dao import AudioDB
from file_helper import find_file_in_dirs
from file_manager import scan_files, search_tracks, track_path_by_id, get_track_by_id, search_artists, update_artist, \
    set_album_release_id_and_fetch_data, fetch_album_image_by_release_id, search_albums, list_album_tracks, \
    get_album_by_id, list_queue

CONFIG_FILE_NAME = "config.json"
CONFIG_DB_NAME = 'db_name'
config_json: dict = {}

def read_config() -> dict:
    path = ''
    if os.name == 'nt':
        path = PureWindowsPath(CONFIG_FILE_NAME)
    else:
        path = Path(f'{CONFIG_FILE_NAME}')

    filename = os.path.join(path)
    print(f'>> DEBUG secrets path: >> {filename}')
    try:
        with open(filename, mode='r') as f:
            res = json.loads(f.read())
            return dict(res)
    except FileNotFoundError:
        print(f'!! Secrets not found !!')
        return {}

config_json = read_config()

audio_db = AudioDB(config_json[CONFIG_DB_NAME])

audio_db.init_db()

CLIENT_PORT = config_json.get('client_port')

CONFIG_SOURCES = "sources"

print(f'*** CONFIGURED CLIENT PORT: {CLIENT_PORT} ***')

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    # localhost or any private LAN address, so a changed IP doesn't break the UI
    allow_origin_regex=(
        r"http://(localhost|127\.0\.0\.1"
        r"|192\.168\.\d+\.\d+"
        r"|10\.\d+\.\d+\.\d+"
        r"|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+"
        r"):5173"
    ),
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

active_tokens: set[str] = set()

def require_admin(token: Annotated[str, Depends(oauth2_scheme)]):
    if token not in active_tokens:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin login required",
            headers={"WWW-Authenticate": "Bearer"},
        )

ADMIN_ONLY = [Depends(require_admin)]

scan_lock = threading.Lock()

@app.exception_handler(RequestException)
def handle_metadata_service_error(request: Request, error: RequestException):
    print(f"Metadata request failed: {error}")
    return JSONResponse(status_code=502, content={"detail": "Fetching metadata failed"})

# Routes below use plain "def" so FastAPI runs them in worker threads: their database,
# file and network calls would otherwise block every other request, including playing music

"""
# == MusicBrainz API == #
# artist info as json (mbid)
https://musicbrainz.org/ws/2/artist/6b4e962d-3dbc-4bda-82f0-25d35786f076?fmt=json
# artist's releases (albums/singles)
https://musicbrainz.org/ws/2/release-group/?artist=6b4e962d-3dbc-4bda-82f0-25d35786f076&fmt=json
# release info as json (release_id)
https://musicbrainz.org/ws/2/release/a95f2543-e597-4481-99b8-31e5d1d6d0b4?fmt=json
# release cover art as json (release_id)
https://coverartarchive.org/release/a95f2543-e597-4481-99b8-31e5d1d6d0b4

"""

"""
USAGE:
# /src
uvicorn main:app --host 0.0.0.0 --port 9000

# under ui dir
npm run dev -- --host 0.0.0.0

# see own network IP
$ ipconfig getifaddr en0
<result>
# on other device within same network:
<result>:9001/test.html

about media codecs;

| Media     | Best compatibility | Good modern option | Avoid as default                                  |
| --------- | ------------------ | ------------------ | ------------------------------------------------- |
| Video     | H.264/AVC          | H.265/HEVC         | VP8, MPEG-4 Part 2                                |
| Video     | 8-bit `yuv420p`    | 10-bit HEVC        | unusual pixel formats                             |
| Audio     | AAC-LC             | Opus               | exotic codecs                                     |
| Audio     | MP3                | —                  | AC-3/E-AC-3 if broad browser support is important |
| Container | MP4                | WebM               | MKV for browser playback                          |

TODO:
- how to make sure codecs are ok?
- custom UI for streaming
"""

"""
TODO:
- wikidata for artist images or fallback to some album image..?
- wikidata usage:
    https://query.wikidata.org/sparql?query=SELECT%20%3Fitem%20%3Fimage%20WHERE%20%7B%20%20%3Fitem%20wdt%3AP434%20%22<MBID_GOES_HERE>%22%20.%20%20OPTIONAL%20%7B%20%20%20%20%3Fitem%20wdt%3AP18%20%3Fimage%20.%20%20%7D%7D&format=json
"""

@app.post("/token")
async def login(form_data: Annotated[OAuth2PasswordRequestForm, Depends()]):
    print("LOGIN ATTEMPT...")
    admin_access_passes: bool = config_json.get("internal_pw") == form_data.password
    if not admin_access_passes:
        raise HTTPException(status_code=400, detail="Invalid password")

    token = secrets.token_urlsafe(32)
    active_tokens.add(token)
    return {
        "access_token": token,
        "token_type": "bearer"
    }

@app.get("/network-host")
def network_host():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as udp_socket:
            # Connecting a UDP socket sends nothing; it only picks the network interface in use.
            # 192.0.2.1 is reserved for documentation, so it never belongs to a real device
            udp_socket.connect(("192.0.2.1", 1))
            return {"host": udp_socket.getsockname()[0]}
    except OSError:
        raise HTTPException(status_code=503, detail="Not connected to a network")

@app.post("/scan", dependencies=ADMIN_ONLY)
def scan():
    if not scan_lock.acquire(blocking=False):
        raise HTTPException(status_code=409, detail="A scan is already running")

    try:
        scan_files(audio_db, config_json[CONFIG_SOURCES])
    finally:
        scan_lock.release()

    return Response(
        "OK",
        200
    )

"""
from fastapi import Query

@app.get("/search-tracks")
def search_tracks(
    query: str = Query(min_length=1, max_length=100)
):
    return search_tracks_from_db(audio_db, query)
"""
@app.get('/search-tracks')
def search(query: str | None):
    return search_tracks(audio_db, query)

@app.get('/list-artists', dependencies=ADMIN_ONLY)
def list_artists_for_settings(has_mbid: bool | None = None):
    return search_artists(audio_db, has_mbid=has_mbid, query='')

class UpdateArtistMBID(BaseModel):
    mbid: str

class SetAlbumReleaseId(BaseModel):
    release_id: str

@app.put("/update-artist-mbid/{artist_id}", dependencies=ADMIN_ONLY)
def update_artist_mbid(
    artist_id: int,
    data: UpdateArtistMBID,
):
    update_artist(audio_db, artist_id, data.mbid)

    return {"status": "ok"}

@app.post("/set-album-release-id/{album_id}", dependencies=ADMIN_ONLY)
def set_album_release_id(
        album_id: int,
        data: SetAlbumReleaseId
):
    set_album_release_id_and_fetch_data(audio_db, album_id, data.release_id)

@app.get("/artists")
def get_albums(query: str | None):
    return search_artists(audio_db, query=query, has_mbid=None)

@app.get("/albums")
def get_albums(query: str | None):
    return search_albums(audio_db, query)

@app.get("/albums/{release_id}/image")
def get_album_image(release_id: str):
    row = fetch_album_image_by_release_id(audio_db, release_id)

    if row is None or row["data"] is None:
        print(f"Album image not found: release_id={release_id!r}")
        raise HTTPException(status_code=404, detail="Image not found")

    image_name, image_data = row

    return Response(
        content=image_data,
        media_type="image/jpeg",
    )

@app.get('/track-by-id/{track_id}')
def track_by_id(track_id: int):
    track_opt = get_track_by_id(audio_db, track_id)
    if track_opt is None:
        raise HTTPException(
            status_code=404,
            detail="Track not found",
        )
    return track_opt

class AddToQueue(BaseModel):
    track_id: int

@app.get("/queue")
def get_queue():
    return list_queue(audio_db)

@app.post("/queue")
def add_to_queue(data: AddToQueue):
    if audio_db.track_by_id(data.track_id) is None:
        raise HTTPException(status_code=404, detail="Track not found")

    audio_db.add_to_queue(data.track_id)

    return {"status": "ok"}

@app.delete("/queue/{queue_item_id}", dependencies=ADMIN_ONLY)
def remove_from_queue(queue_item_id: int):
    audio_db.remove_from_queue(queue_item_id)

    return {"status": "ok"}

@app.delete("/queue", dependencies=ADMIN_ONLY)
def clear_queue():
    audio_db.clear_queue()

    return {"status": "ok"}

@app.get('/album/{album_id}')
def get_album(album_id: int):
    return get_album_by_id(audio_db, album_id)

@app.get('/album/{album_id}/tracks')
def album_trakcs(album_id: int):
    return list_album_tracks(audio_db, album_id)

def stream_file(requested_path: str, request: Request):
    file_path = find_file_in_dirs(config_json.get(CONFIG_SOURCES, []), requested_path)

    if file_path is None:
        raise HTTPException(status_code=404, detail="File not found")

    range_header = request.headers.get("range")

    if not range_header:
        return FileResponse(
            file_path,
            media_type="audio/mp3",
            headers={
                "Accept-Ranges": "bytes",
            },
        )
    file_size = os.path.getsize(file_path)
    start = 0
    end = 0

    try:
        range_value = range_header.replace("bytes=", "")
        start_str, end_str = range_value.split("-", 1)

        start = int(start_str) if start_str else 0
        end = int(end_str) if end_str else file_size - 1

    except (ValueError, IndexError):
        return {"error": "Invalid range"}

    start = max(0, start)
    end = min(end, file_size - 1)

    if start > end or start >= file_size:
        return {"error": "Invalid range"}

    content_length = end - start + 1

    def iter_file():
        with open(file_path, "rb") as file:
            file.seek(start)

            remaining = content_length

            while remaining > 0:
                chunk = file.read(min(8192, remaining))

                if not chunk:
                    break

                remaining -= len(chunk)
                yield chunk

    headers = {
        "Content-Range": f"bytes {start}-{end}/{file_size}",
        "Accept-Ranges": "bytes",
        "Content-Length": str(content_length),
    }

    return StreamingResponse(
        iter_file(),
        status_code=206,
        media_type="audio/mp3",
        headers=headers,
    )


@app.get("/stream/track/{track_id}")
def stream_track(track_id: int, request: Request):
    track_path = track_path_by_id(audio_db, track_id)

    if track_path is None:
        raise HTTPException(
            status_code=404,
            detail="Track not found",
        )

    return stream_file(os.path.abspath(track_path), request)


@app.get("/stream/{path:path}")
def stream_by_path(path: str, request: Request):
    return stream_file(path, request)
