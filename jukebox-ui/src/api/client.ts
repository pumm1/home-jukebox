// The backend runs on the same machine that serves the UI
export const API_URL = `http://${window.location.hostname}:9000`

export const streamPath = (file: string): string =>
  `${API_URL}/stream/${encodeURI(file)}`

export const streamPathById = (trackId: number): string =>
  `${API_URL}/stream/track/${trackId}`

export const ADMIN_LOGIN_EXPIRED = "admin-login-expired"

const adminFetch = async (
  path: string,
  options: RequestInit = {},
) => {
  const token = localStorage.getItem("admin_token");

  const headers = new Headers(options.headers);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  // The backend forgets its tokens when it restarts
  if (response.status === 401) {
    window.dispatchEvent(new Event(ADMIN_LOGIN_EXPIRED))
  }

  if (!response.ok) {
    throw new Error(
      `API error ${response.status}: ${await response.text()}`
    );
  }

  return response;
}

export const login = async (password: string) => {
  const body = new URLSearchParams();

  body.set("username", "admin");
  body.set("password", password);

  const response = await fetch(`${API_URL}/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!response.ok) {
    throw new Error("Invalid password");
  }

  const data = await response.json();

  localStorage.setItem("admin_token", data.access_token);

  return data;
}

export async function scan() {
  await adminFetch(`/scan`, {
    method: "POST",
  });

  console.log(`Scan done`)
}

export const getNetworkHost = async (): Promise<string> => {
  const response = await fetch(`${API_URL}/network-host`)

  if (!response.ok) {
    throw new Error(`Network host failed: ${response.status}`)
  }

  const { host } = await response.json() as { host: string }

  return host
}

export interface TrackRes {
  id: number
  title: string
  artist_id?: number,
  artist_name?: string
  album_id?: number
  album_name?: string
}

export interface AlbumRes {
  id: number
  title: string
  artist_id: number
  artist_name: string
  mb_release_id?: string | null
}

export interface ArtistRes {
  id: number
  name: string
  mbid?: string | null
  country?: string | null
  spotify?: string | null
  youtube?: string | null
  official?: string | null
  disambiguation?: string | null
  albums: AlbumRes[]
}

export const searchTracks = async (query: string): Promise<TrackRes[]> => {
  const params = new URLSearchParams({
    query,
  });

  const response = await fetch(
    `${API_URL}/search-tracks?${params.toString()}`
  );

  if (!response.ok) {
    throw new Error(`Search failed: ${response.status}`);
  }

  return await response.json() as TrackRes[];
}

export const getAlbum = async (album_id: number): Promise<AlbumRes> => {
  const response = await fetch(`${API_URL}/album/${album_id}`)

  if (!response.ok) {
    throw new Error(`Search failed: ${response.status}`)
  }

  return await response.json() as AlbumRes
}

export const searchAlbums = async (query: string): Promise<AlbumRes[]> => {
  const params = new URLSearchParams({
    query,
  });

  const response = await fetch(
    `${API_URL}/albums?${params.toString()}`
  );

  if (!response.ok) {
    throw new Error(`Search failed: ${response.status}`);
  }

  return await response.json() as AlbumRes[]
}

export const searchArtists = async (query: string): Promise<ArtistRes[]> => {
  const params = new URLSearchParams({
    query,
  });

  const response = await fetch(
    `${API_URL}/artists?${params.toString()}`
  );

  if (!response.ok) {
    throw new Error(`Search failed: ${response.status}`);
  }

  return await response.json() as ArtistRes[];
}

export const listArtists = async (query: string, has_mbid?: boolean): Promise<ArtistRes[]> => {
  const params = new URLSearchParams({ query });

  if (has_mbid !== undefined) {
    params.set("has_mbid", String(has_mbid));
  }

  const response = await adminFetch(
    `/list-artists?${params.toString()}`
  );

  return await response.json() as ArtistRes[];
}

export const updateArtistMBID = async (
  artist_id: number,
  mbid: string
) => {
  await adminFetch(
    `/update-artist-mbid/${artist_id}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        mbid,
      }),
    }
  );

  console.log("Artist MBID updated");
}

export const updateTrackTitle = async (trackId: number, title: string) => {
  await adminFetch(`/update-track-title/${trackId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  })
}

export const updateAlbumReleaseId = async (
  album_id: number,
  release_id: string
) => {
  await adminFetch(
    `/set-album-release-id/${album_id}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        release_id,
      }),
    }
  );

  console.log("Artist MBID updated");
}

export const albumImageUrl = (releaseId: string): string =>
  `${API_URL}/albums/${encodeURIComponent(releaseId)}/image`

export const albumTracks = async (album_id: number) => {
  const response = await fetch(
    `${API_URL}/album/${album_id}/tracks`
  );

  if (!response.ok) {
    throw new Error(`Album tracks failed: ${response.status}`);
  }

  return await response.json() as TrackRes[];
}

export interface QueueItem {
  id: number
  position: number
  track: TrackRes
}

export const getQueue = async (): Promise<QueueItem[]> => {
  const response = await fetch(`${API_URL}/queue`)

  if (!response.ok) {
    throw new Error(`Queue failed: ${response.status}`)
  }

  return await response.json() as QueueItem[]
}

export const addToQueue = async (track_id: number) => {
  const response = await fetch(`${API_URL}/queue`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ track_id }),
  })

  if (!response.ok) {
    throw new Error(`Adding to queue failed: ${response.status}`)
  }
}

export const removeFromQueue = async (queueItemId: number) => {
  await adminFetch(`/queue/${queueItemId}`, { method: "DELETE" })
}

export const clearQueue = async () => {
  await adminFetch("/queue", { method: "DELETE" })
}
