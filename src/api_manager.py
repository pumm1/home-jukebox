import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

BASE_URL = "https://musicbrainz.org/ws/2"
COVER_ART_URL = "https://coverartarchive.org/release-group/"

HEADERS = {
    "User-Agent": "JukeBox/1.0.0 (https://github.com/pumm1/home-jukebox)",
    "Accept": "application/json",
}

session = requests.Session()
session.headers.update(HEADERS)

retry = Retry(
    total=5,
    backoff_factor=1,
    backoff_max=30,
    status_forcelist=[429, 500, 502, 503, 504],
    allowed_methods=["GET"],
    respect_retry_after_header=True,
)

adapter = HTTPAdapter(max_retries=retry)
session.mount("https://", adapter)
session.mount("http://", adapter)

BASE_URL = "https://musicbrainz.org/ws/2"
COVER_ART_URL = "https://coverartarchive.org/release-group/"


HEADERS = {
    "User-Agent": "JukeBox/1.0.0 (https://github.com/pumm1/home-jukebox)",
    "Accept": "application/json",
}


def get_cover_art(release_id: str):
    url = f"{COVER_ART_URL}/{release_id}?fmt=json"

    response = session.get(url, timeout=10)
    # The archive answers 404 when a release has no cover art
    if response.status_code == 404:
        return None, None
    response.raise_for_status()

    data = response.json()

    # Prefer the approved front image
    image = next(
        (
            image
            for image in data.get("images", [])
            if image.get("front") and image.get("approved")
        ),
        None,
    )

    if image is None:
        return None, None

    image_url = image["thumbnails"]["500"]

    # Now download the actual image
    image_response = session.get(image_url, timeout=30)
    image_response.raise_for_status()

    image_data = image_response.content

    return image_url, image_data

def get_release(release_id: str):
    # MusicBrainz release
    release_url = f"{BASE_URL}/release-group/{release_id}"

    release_response = session.get(release_url, timeout=30)
    release_response.raise_for_status()

    release_data = release_response.json()

    # Cover Art Archive
    image_url, image_data = get_cover_art(release_id)

    return release_data, image_url, image_data

def get_artist_info_by_mbid(mbid: str):
    artist_url = f"{BASE_URL}/artist/{mbid}?inc=url-rels&fmt=json"
    artist_response = session.get(artist_url, timeout=30)
    artist_response.raise_for_status()

    artist_data = artist_response.json()
    return artist_data