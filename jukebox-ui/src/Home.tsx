import { QRCodeSVG } from 'qrcode.react'
import { getNetworkHost } from './api/client'
import { Message } from './components/Message'
import { useFetched } from './hooks/useFetched'
import { Queue, type QueueProps } from './Queue'

import './Home.css'

// On another device "localhost" would point to that device itself, so the backend provides the real address
const getShareUrl = async (): Promise<string> => {
    const { hostname, origin, port } = window.location
    const isLocalOnly = hostname === 'localhost' || hostname === '127.0.0.1'

    return isLocalOnly ? `http://${await getNetworkHost()}:${port}` : origin
}

interface HomeProps {
    queue: QueueProps
}

export const Home = ({ queue }: HomeProps) => {
    const { data: url, failed } = useFetched(getShareUrl, undefined)

    return (
        <div className="home">
            <Queue {...queue} />
            <aside className="share">
                <h3>Use from your phone</h3>
                <p>Connect to the same Wi-Fi and scan the code.</p>
                {failed && <Message>Couldn't find this computer's network address. Check that the server is running.</Message>}
                {url && (
                    <>
                        <QRCodeSVG className="qrCode" value={url} size={180} marginSize={4} title={`QR code for ${url}`} />
                        <a href={url}>{url}</a>
                    </>
                )}
            </aside>
        </div>
    )
}
