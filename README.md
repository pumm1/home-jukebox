# Home Jukebox

Plays a local music library in the browser, on any device in the home network.

- `src`: FastAPI backend, SQLite database
- `jukebox-ui`: React UI

## Setup

Requires Python 3.10+ and Node 22.12+.

### Backend

```shell
cd src

# PowerShell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt

# Mac/Linux
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

Create `src/config.json`:

```json
{
  "db_name": "jukebox.db",
  "sources": ["<path_to>/Media"],
  "internal_pw": "admin-password"
}
```

- `db_name`: database file, created on first start
- `sources`: folders that contain a `Music` folder
- `internal_pw`: admin password for the UI

Music must be organized like this:

```
<path_to>/Media/Music/<artist>/<album>/<track>.mp3
<path_to>/Media/Music/<artist>/<track>.mp3
<path_to>/Media/Music/<track>.mp3
```

Files directly under `Music` are added without an artist.

Supported files: mp3, m4a, aac, flac, ogg, opus, wav.

### UI

```shell
cd jukebox-ui
npm install
```

## Run

Backend, in `src`:

```shell
# PowerShell
.\.venv\Scripts\python -m uvicorn main:app --host 0.0.0.0 --port 9000

# Mac/Linux
.venv/bin/python -m uvicorn main:app --host 0.0.0.0 --port 9000
```

UI, in `jukebox-ui`:

```shell
npm run dev -- --host 0.0.0.0
```

The UI expects these ports: 9000 for the backend, 5173 for the UI.

## Usage

1. Open http://localhost:5173. On other devices, scan the QR code on the home page.
2. Select **Admin login** and enter `internal_pw`.
3. Select **Scan** to load the music. Scan again after adding or removing files or changing `sources`.
4. Play tracks or add them to the queue from **Tracks** or **Albums**. Playing a track continues through its list, then the queue. With repeat on, the list starts over instead. Shuffle plays the list or queue in random order.

To fetch artist info and album covers, set the MusicBrainz IDs in **Settings** (admin only).

Track names can be edited in **Settings** > **Tracks**. Files are not renamed.

## Tests

In `src`:

```shell
# PowerShell
.\.venv\Scripts\python -m unittest discover tests

# Mac/Linux
.venv/bin/python -m unittest discover tests
```
