import { getAlbum, getTrackById } from './api/client'
import { AudioPlayer } from './AudioPlayer'
import { useFetched } from './hooks/useFetched'

import './PlayerBarFooter.css'

const getSelectedTrack = async (trackId?: number) =>
    trackId === undefined ? undefined : getTrackById(trackId)

const getTrackAlbum = async (albumId?: number | null) =>
    albumId ? getAlbum(albumId) : undefined

interface PlayerBarFooterProps {
    trackId?: number
}

const PlayerBarFooter = ({ trackId }: PlayerBarFooterProps) => {
    const { data: track } = useFetched(getSelectedTrack, trackId)
    const { data: album } = useFetched(getTrackAlbum, track?.album_id)

    return (
        <footer className="playerBarFooter">
            <AudioPlayer track={track} coverReleaseId={album?.mb_release_id} />
        </footer>
    )
}

export default PlayerBarFooter
