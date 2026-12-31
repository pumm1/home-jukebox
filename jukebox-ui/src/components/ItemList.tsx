import { Fragment } from 'react'
import { Message } from './Message'

import './ItemList.css'

interface ItemListProps<T> {
    items?: T[]
    failed?: boolean
    failedMessage?: string
    emptyMessage: string
    renderItem: (item: T, index: number, items: T[]) => React.ReactNode
}

export const ItemList = <T extends { id: number | string }>({
    items,
    failed,
    failedMessage = "Couldn't load this. Check that the server is running.",
    emptyMessage,
    renderItem,
}: ItemListProps<T>) => {
    if (failed) return <Message>{failedMessage}</Message>
    if (!items) return null
    if (items.length === 0) return <Message>{emptyMessage}</Message>

    return (
        <div className="itemList">
            {items.map((item, index) => <Fragment key={item.id}>{renderItem(item, index, items)}</Fragment>)}
        </div>
    )
}
