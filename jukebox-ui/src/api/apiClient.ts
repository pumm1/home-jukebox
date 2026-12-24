const API_URL = "https://musicbrainz.org/ws/2"

export interface ReleaseListing {
    id: string
    title: string
    'first-release-date': string,
}

export interface ArtistListing {
    id: string
    name: string
    country?: string
    disambiguation?: string
}

interface ReleaseGroups {
    "release-groups": ReleaseListing[]
}

interface ArtistSearchResult {
    artists: ArtistListing[]
}

const fetchMusicBrainz = async <T>(path: string, params: Record<string, string>): Promise<T> => {
    const query = new URLSearchParams({ ...params, fmt: "json" })
    // Custom headers such as User-Agent would trigger a CORS preflight, which MusicBrainz rejects
    const response = await fetch(`${API_URL}/${path}?${query}`)

    if (!response.ok) {
        throw new Error(`MusicBrainz API error: ${response.status} ${response.statusText}`)
    }

    return await response.json() as T
}

export const artistPageUrl = (mbid: string): string =>
    `https://musicbrainz.org/artist/${encodeURIComponent(mbid)}`

export const listArtistReleases = async (mbid: string): Promise<ReleaseListing[]> => {
    const result = await fetchMusicBrainz<ReleaseGroups>("release-group/", { artist: mbid })

    return result["release-groups"]
}

export const searchMusicBrainzArtists = async (name: string): Promise<ArtistListing[]> => {
    // dismax treats the query as plain text, so names like "AC/DC" aren't parsed as search syntax
    const result = await fetchMusicBrainz<ArtistSearchResult>("artist/", { query: name, dismax: "true" })

    return result.artists
}
