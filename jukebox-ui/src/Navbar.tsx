import { useState } from 'react'
import { login, scan } from './api/client'
import { Button } from './components/Button'
import { SegmentedControl, type SegmentOption } from './components/SegmentedControl'

import './Navbar.css'

export type PageModal = 'tracks' | 'albums' | 'artists' | 'settings'

const libraryPages: SegmentOption<PageModal>[] = [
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
    setIsAdmin: (isAdmin: boolean) => void
}

const Navbar = ({ modal, setModal, isAdmin, setIsAdmin }: NavbarProps) => {
    const [isScanning, setIsScanning] = useState(false)

    const handleLogout = () => {
        localStorage.removeItem('admin_token')
        setIsAdmin(false)
    }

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
            setIsAdmin(true)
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
                        <Button onClick={handleLogout}>Log out</Button>
                    </>
                    : <Button onClick={handleLogin}>Admin login</Button>
                }
            </div>
        </nav>
    )
}

export default Navbar
