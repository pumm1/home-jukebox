import './DetailList.css'

interface Detail {
    label: string
    value?: React.ReactNode
}

interface DetailListProps {
    details: Detail[]
}

export const DetailList = ({ details }: DetailListProps) =>
    <dl className="detailList">
        {details.filter(({ value }) => !!value).map(({ label, value }) =>
            <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
            </div>
        )}
    </dl>
