import { useState } from 'react'
import { login, scan } from './api/client'
import { Button } from './components/Button'
import { SegmentedControl, type SegmentOption } from './components/SegmentedControl'

import './Navbar.css'

export type PageModal = 'home' | 'tracks' | 'albums' | 'artists' | 'settings'

const libraryPages: SegmentOption<PageModal>[] = [
    { value: 'home', label: 'Home' },
    { value: 'tracks', label: 'Tracks' },
    { value: 'albums', label: 'Albums' },
    { value: 'artists', label: 'Artists' },
]

const adminPages: SegmentOption<PageModal>[] = [
    ...libraryPages,
    { value: 'settings', label: 'Settings' },
]

interface NavbarProps {
    modal: PageModal
    setModal: (modal: PageModal) => void
    isAdmin: boolean
    onLogin: () => void
    onLogout: () => void
}

const Navbar = ({ modal, setModal, isAdmin, onLogin, onLogout }: NavbarProps) => {
    const [isScanning, setIsScanning] = useState(false)

    const handleScan = async () => {
        setIsScanning(true)
        try {
            await scan()
        } catch {
            alert('Scan failed')
        } finally {
            setIsScanning(false)
        }
    }

    const handleLogin = async () => {
        const password = prompt('Admin password')
        if (!password) return

        try {
            await login(password)
            onLogin()
        } catch {
            alert('Invalid password')
        }
    }

    return (
        <nav className="navbar">
            <SegmentedControl
                label="Pages"
                options={isAdmin ? adminPages : libraryPages}
                value={modal}
                onChange={setModal}
            />
            <div className="navbarActions">
                {isAdmin
                    ? <>
                        <Button disabled={isScanning} onClick={handleScan}>{isScanning ? 'Scanning…' : 'Scan'}</Button>
                        <Button onClick={onLogout}>Log out</Button>
                    </>
                    : <Button onClick={handleLogin}>Admin login</Button>
                }
            </div>
        </nav>
    )
}

export default Navbar
