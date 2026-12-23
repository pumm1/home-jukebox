import { useState } from 'react'
import { AlbumLibrary, ArtistLibrary, TrackLibrary } from './Library'
import Navbar, { type PageModal } from './Navbar'
import PlayerBarFooter from './PlayerBarFooter'
import Settings from './Settings'

import './App.css'

const App = () => {
    const [isAdmin, setIsAdmin] = useState(!!localStorage.getItem('admin_token'))
    const [pageModal, setPageModal] = useState<PageModal>('tracks')
    const [trackId, setTrackId] = useState<number>()

    return (
        <div className="app">
            <Navbar modal={pageModal} setModal={setPageModal} isAdmin={isAdmin} setIsAdmin={setIsAdmin} />

            <main className="pageContents">
                {pageModal === 'tracks' && <TrackLibrary setTrack={setTrackId} />}
                {pageModal === 'albums' && <AlbumLibrary setTrack={setTrackId} />}
                {pageModal === 'artists' && <ArtistLibrary />}
                {pageModal === 'settings' && <Settings />}
            </main>

            <PlayerBarFooter trackId={trackId} />
        </div>
    )
}

export default App
