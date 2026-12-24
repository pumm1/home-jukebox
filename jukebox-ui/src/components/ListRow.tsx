import './ListRow.css'

interface ListRowProps {
    title: React.ReactNode
    subtitle?: React.ReactNode
    leading?: React.ReactNode
    trailing?: React.ReactNode
    selected?: boolean
    onClick?: () => void
}

export const ListRow = ({ title, subtitle, leading, trailing, selected, onClick }: ListRowProps) =>
    <div className={selected ? 'listRow selected' : 'listRow'}>
        {leading}
        <div className="listRowText">
            {onClick
                ? <button type="button" className="listRowTitle" aria-pressed={!!selected} onClick={onClick}>{title}</button>
                : <span className="listRowTitle">{title}</span>
            }
            {subtitle && <span className="listRowSubtitle">{subtitle}</span>}
        </div>
        {trailing && <div className="listRowTrailing">{trailing}</div>}
    </div>
