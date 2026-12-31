import os
from pathlib import Path

AUDIO_EXTENSIONS = {'.mp3', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.wav'}


def make_path(dir_path: str, file_name: str) -> str:
    return os.path.join(dir_path, file_name)

def is_not_hidden_file(file_name: str) -> bool:
    return not file_name.startswith('.')

def is_audio_file(file_name: str) -> bool:
    return is_not_hidden_file(file_name) and Path(file_name).suffix.lower() in AUDIO_EXTENSIONS

def is_dir(absolute_path: str) -> bool:
    return os.path.isdir(absolute_path)

# Compares paths instead of text, because the config may use "/" where Windows paths have "\"
def is_inside(path: str, directory: str) -> bool:
    return Path(path).is_relative_to(directory)

def list_dirs(absolute_path: str):
    return os.listdir(absolute_path)

def tracks_list(
    artist_id: int | None,
    album_id: int | None,
    track_paths: list[tuple[str, str]]
):
    return [
        [artist_id, album_id, track, path]
        for track, path in track_paths
    ]

def find_file_in_dirs(allowed_dirs: list[str], file_path: str) -> Path | None:
    for allowed_dir in allowed_dirs:
        root = Path(allowed_dir).resolve()
        # Resolving removes any "..", and joining an absolute path replaces the root, so check the final location
        candidate = (root / file_path).resolve()
        if candidate.is_relative_to(root) and candidate.is_file():
            return candidate

    return None

def generate_track_paths(album_path: str, tracks: list[str]) -> list[tuple[str, str]]:
    album_dir = Path(album_path)

    return [
        (Path(track).stem, str(album_dir / track))
        for track in tracks
    ]