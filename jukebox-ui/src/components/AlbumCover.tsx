import { useState } from 'react'
import { albumImageUrl } from '../api/client'

import './AlbumCover.css'

interface AlbumCoverProps {
    releaseId?: string | null
    size?: 'small' | 'large'
}

export const AlbumCover = ({ releaseId, size = 'small' }: AlbumCoverProps) => {
    const [failedId, setFailedId] = useState<string | null>(null)
    const hasImage = !!releaseId && releaseId !== failedId

    return (
        <div className={`albumCover ${size}`}>
            {hasImage && <img src={albumImageUrl(releaseId)} alt="" onError={() => setFailedId(releaseId)} />}
        </div>
    )
}
