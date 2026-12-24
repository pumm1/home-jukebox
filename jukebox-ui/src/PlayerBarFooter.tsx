import { getAlbum } from './api/client'
import { AudioPlayer, type AudioPlayerProps } from './AudioPlayer'
import { useFetched } from './hooks/useFetched'

import './PlayerBarFooter.css'

const getTrackAlbum = async (albumId?: number | null) =>
    albumId ? getAlbum(albumId) : undefined

type PlayerBarFooterProps = Omit<AudioPlayerProps, 'coverReleaseId'>

const PlayerBarFooter = (props: PlayerBarFooterProps) => {
    const { data: album } = useFetched(getTrackAlbum, props.track?.album_id)

    return (
        <footer className="playerBarFooter">
            <AudioPlayer {...props} coverReleaseId={album?.mb_release_id} />
        </footer>
    )
}

export default PlayerBarFooter
