import { useState } from 'react'
import { IconButton } from './Button'

import './CopyableText.css'

const COPIED_FEEDBACK_MS = 2500

interface CopyableTextProps {
    text: string
}

export const CopyableText = ({ text }: CopyableTextProps) => {
    const [isCopied, setIsCopied] = useState(false)

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text)
            setIsCopied(true)
            setTimeout(() => setIsCopied(false), COPIED_FEEDBACK_MS)
        } catch (error) {
            // Browsers block the clipboard on plain-http LAN addresses; the text can still be selected by hand
            console.error('Copying failed', error)
        }
    }

    return (
        <span className="copyableText">
            <code>{text}</code>
            <IconButton icon={isCopied ? 'copied' : 'copy'} label={isCopied ? 'Copied' : 'Copy'} onClick={copy} />
        </span>
    )
}
