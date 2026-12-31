import { useState } from 'react'
import { addToQueue, albumTracks, getAlbum, searchAlbums, searchArtists, searchTracks } from './api/client'
import type { AlbumRes, ArtistRes, TrackRes } from './api/client'
import { AlbumCover } from './components/AlbumCover'
import { IconButton, LinkButton } from './components/Button'
import { DetailList } from './components/DetailList'
import { ExternalLink } from './components/ExternalLink'
import { ItemList } from './components/ItemList'
import { ListRow } from './components/ListRow'
import { SearchableList } from './components/SearchableList'
import { SplitView } from './components/SplitView'
import { useFetched } from './hooks/useFetched'

import './Library.css'

interface LibraryProps {
    onPlay: (track: TrackRes, tracks: TrackRes[]) => void
    onQueued: () => void
}

const ADDED_FEEDBACK_MS = 1500

interface AddToQueueButtonProps {
    track: TrackRes
    onQueued: () => void
}

const AddToQueueButton = ({ track, onQueued }: AddToQueueButtonProps) => {
    const [isAdded, setIsAdded] = useState(false)

    const add = async () => {
        try {
            await addToQueue(track.id)
            setIsAdded(true)
            setTimeout(() => setIsAdded(false), ADDED_FEEDBACK_MS)
            onQueued()
        } catch (error) {
            console.error('Adding to the queue failed', error)
            alert("Couldn't add the track to the queue")
        }
    }

    return (
        <IconButton
            icon={isAdded ? 'check' : 'queueAdd'}
            label={isAdded ? 'Added to the queue' : `Add ${track.title} to the queue`}
            onClick={add}
        />
    )
}

interface TrackRowProps extends LibraryProps {
    track: TrackRes
    /** The list this row is in, played onwards from the track */
    tracks: TrackRes[]
    onSelectAlbum?: (id: number) => void
}

const TrackRow = ({ track, tracks, onPlay, onQueued, onSelectAlbum }: TrackRowProps) => {
    const { title, artist_name, album_id, album_name } = track

    return (
        <ListRow
            title={title}
            subtitle={
                <>
                    {artist_name}
                    {!!album_id && onSelectAlbum && (
                        <> · <LinkButton onClick={() => onSelectAlbum(album_id)}>{album_name}</LinkButton></>
                    )}
                </>
            }
            trailing={
                <>
                    <AddToQueueButton track={track} onQueued={onQueued} />
                    <IconButton icon="play" label={`Play ${title}`} onClick={() => onPlay(track, tracks)} />
                </>
            }
        />
    )
}

interface AlbumRowProps {
    album: AlbumRes
    subtitle?: string
    selected?: boolean
    onClick?: () => void
}

const AlbumRow = ({ album, ...rowProps }: AlbumRowProps) =>
    <ListRow title={album.title} leading={<AlbumCover releaseId={album.mb_release_id} />} {...rowProps} />

interface AlbumDetailProps extends LibraryProps {
    albumId: number
}

const AlbumDetail = ({ albumId, onPlay, onQueued }: AlbumDetailProps) => {
    const { data: album } = useFetched(getAlbum, albumId)
    const { data: tracks, failed } = useFetched(albumTracks, albumId)

    return (
        <>
            {album && (
                <header className="albumHeader">
                    <AlbumCover releaseId={album.mb_release_id} size="large" />
                    <div>
                        <h2>{album.title}</h2>
                        <p>{album.artist_name}</p>
                    </div>
                </header>
            )}
            <ItemList
                items={tracks}
                failed={failed}
                emptyMessage="This album has no tracks."
                renderItem={(track, _index, tracks) => <TrackRow track={track} tracks={tracks} onPlay={onPlay} onQueued={onQueued} />}
            />
        </>
    )
}

export const TrackLibrary = ({ onPlay, onQueued }: LibraryProps) => {
    const [albumId, setAlbumId] = useState<number>()

    return (
        <SplitView
            main={
                <SearchableList
                    label="Search tracks"
                    emptyMessage="No tracks found."
                    search={searchTracks}
                    renderItem={(track, _index, tracks) => <TrackRow track={track} tracks={tracks} onPlay={onPlay} onQueued={onQueued} onSelectAlbum={setAlbumId} />}
                />
            }
            detail={albumId && <AlbumDetail key={albumId} albumId={albumId} onPlay={onPlay} onQueued={onQueued} />}
            placeholder="Select a track's album to see it here."
        />
    )
}

export const AlbumLibrary = ({ onPlay, onQueued }: LibraryProps) => {
    const [albumId, setAlbumId] = useState<number>()

    return (
        <SplitView
            main={
                <SearchableList
                    label="Search albums"
                    emptyMessage="No albums found."
                    search={searchAlbums}
                    renderItem={album =>
                        <AlbumRow
                            album={album}
                            subtitle={album.artist_name}
                            selected={album.id === albumId}
                            onClick={() => setAlbumId(album.id)}
                        />
                    }
                />
            }
            detail={albumId && <AlbumDetail key={albumId} albumId={albumId} onPlay={onPlay} onQueued={onQueued} />}
            placeholder="Select an album to see its tracks."
        />
    )
}

interface ArtistDetailProps {
    artist: ArtistRes
}

const ArtistDetail = ({ artist }: ArtistDetailProps) => {
    const { name, country, youtube, spotify, official, disambiguation, albums } = artist

    return (
        <>
            <h2>{name}</h2>
            <DetailList
                details={[
                    { label: 'Info', value: disambiguation },
                    { label: 'Country', value: country },
                    { label: 'Website', value: official && <ExternalLink href={official}>Official website</ExternalLink> },
                    { label: 'Videos', value: youtube && <ExternalLink href={youtube}>YouTube</ExternalLink> },
                    { label: 'Streaming', value: spotify && <ExternalLink href={spotify}>Spotify</ExternalLink> },
                ]}
            />
            <ItemList
                items={albums}
                emptyMessage="No albums from this artist."
                renderItem={album => <AlbumRow album={album} />}
            />
        </>
    )
}

export const ArtistLibrary = () => {
    const [artist, setArtist] = useState<ArtistRes>()

    return (
        <SplitView
            main={
                <SearchableList
                    label="Search artists"
                    emptyMessage="No artists found."
                    search={searchArtists}
                    renderItem={item =>
                        <ListRow title={item.name} selected={item.id === artist?.id} onClick={() => setArtist(item)} />
                    }
                />
            }
            detail={artist && <ArtistDetail artist={artist} />}
            placeholder="Select an artist to see their details."
        />
    )
}
