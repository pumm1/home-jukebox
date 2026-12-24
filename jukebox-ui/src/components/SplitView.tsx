import { Message } from './Message'

import './SplitView.css'

interface SplitViewProps {
    main: React.ReactNode
    detail?: React.ReactNode
    placeholder?: string
}

export const SplitView = ({ main, detail, placeholder }: SplitViewProps) =>
    <div className="splitView">
        <section className="splitPane">{main}</section>
        <section className={detail ? 'splitPane' : 'splitPane empty'}>
            {detail || (placeholder && <Message>{placeholder}</Message>)}
        </section>
    </div>
