import './Message.css'

interface MessageProps {
    children: React.ReactNode
}

export const Message = ({ children }: MessageProps) =>
    <p className="message">{children}</p>
