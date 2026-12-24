import { useState } from 'react'
import { IconButton } from './Button'
import { ExternalLink } from './ExternalLink'

import './CopyableText.css'

const COPIED_FEEDBACK_MS = 2500

interface CopyableTextProps {
    text: string
    href?: string
}

export const CopyableText = ({ text, href }: CopyableTextProps) => {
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
            <code>{href ? <ExternalLink href={href}>{text}</ExternalLink> : text}</code>
            <IconButton icon={isCopied ? 'copied' : 'copy'} label={isCopied ? 'Copied' : 'Copy'} onClick={copy} />
        </span>
    )
}
