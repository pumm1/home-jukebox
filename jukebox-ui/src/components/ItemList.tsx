import { Fragment } from 'react'
import { Message } from './Message'

import './ItemList.css'

interface ItemListProps<T> {
    items?: T[]
    failed?: boolean
    emptyMessage: string
    renderItem: (item: T) => React.ReactNode
}

export const ItemList = <T extends { id: number | string }>({ items, failed, emptyMessage, renderItem }: ItemListProps<T>) => {
    if (failed) return <Message>Couldn't load this. Check that the server is running.</Message>
    if (!items) return null
    if (items.length === 0) return <Message>{emptyMessage}</Message>

    return (
        <div className="itemList">
            {items.map(item => <Fragment key={item.id}>{renderItem(item)}</Fragment>)}
        </div>
    )
}
