import { useEffect, useState } from 'react'
import { ADMIN_LOGIN_EXPIRED } from './api/client'
import { Home } from './Home'
import { usePlayback } from './hooks/usePlayback'
import { AlbumLibrary, ArtistLibrary, TrackLibrary } from './Library'
import Navbar, { type PageModal } from './Navbar'
import PlayerBarFooter from './PlayerBarFooter'
import Settings from './Settings'

import './App.css'

const App = () => {
    const [isAdmin, setIsAdmin] = useState(!!localStorage.getItem('admin_token'))
    const [pageModal, setPageModal] = useState<PageModal>('home')
    const playback = usePlayback()
    const libraryActions = { onPlay: playback.playTrack, onQueued: playback.refreshQueue }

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
                {pageModal === 'home' && (
                    <Home
                        queue={{
                            items: playback.queue,
                            failed: playback.queueFailed,
                            currentPosition: playback.queuePosition,
                            isPlaying: playback.isPlayingFromQueue,
                            isAdmin,
                            onPlay: playback.playQueueItem,
                            onChanged: playback.refreshQueue,
                        }}
                    />
                )}
                {pageModal === 'tracks' && <TrackLibrary {...libraryActions} />}
                {pageModal === 'albums' && <AlbumLibrary {...libraryActions} />}
                {pageModal === 'artists' && <ArtistLibrary />}
                {pageModal === 'settings' && <Settings />}
            </main>

            <PlayerBarFooter
                track={playback.track}
                hasNext={playback.hasNext}
                onNext={playback.playNext}
                isLooping={playback.isLooping}
                onToggleLoop={playback.toggleLoop}
                isShuffling={playback.isShuffling}
                onToggleShuffle={playback.toggleShuffle}
            />
        </div>
    )
}

export default App
