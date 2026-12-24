import { useEffect, useState } from 'react'
import { ADMIN_LOGIN_EXPIRED } from './api/client'
import { Home } from './Home'
import { AlbumLibrary, ArtistLibrary, TrackLibrary } from './Library'
import Navbar, { type PageModal } from './Navbar'
import PlayerBarFooter from './PlayerBarFooter'
import Settings from './Settings'

import './App.css'

const App = () => {
    const [isAdmin, setIsAdmin] = useState(!!localStorage.getItem('admin_token'))
    const [pageModal, setPageModal] = useState<PageModal>('home')
    const [trackId, setTrackId] = useState<number>()

    const logout = () => {
        localStorage.removeItem('admin_token')
        setIsAdmin(false)
        setPageModal(page => page === 'settings' ? 'home' : page)
    }

    useEffect(() => {
        window.addEventListener(ADMIN_LOGIN_EXPIRED, logout)
        return () => window.removeEventListener(ADMIN_LOGIN_EXPIRED, logout)
    }, [])

    return (
        <div className="app">
            <Navbar modal={pageModal} setModal={setPageModal} isAdmin={isAdmin} onLogin={() => setIsAdmin(true)} onLogout={logout} />

            <main className="pageContents">
                {pageModal === 'home' && <Home />}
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
