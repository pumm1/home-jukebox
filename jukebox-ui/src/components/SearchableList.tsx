import { useState } from 'react'
import { useFetched } from '../hooks/useFetched'
import { ItemList } from './ItemList'
import { TextInput } from './TextInput'

import './SearchableList.css'

interface SearchableListProps<T> {
    label: string
    emptyMessage: string
    search: (query: string) => Promise<T[]>
    renderItem: (item: T) => React.ReactNode
}

export const SearchableList = <T extends { id: number }>({ label, search, ...listProps }: SearchableListProps<T>) => {
    const [query, setQuery] = useState('')
    const { data, failed } = useFetched(search, query)

    return (
        <>
            <div className="searchBar">
                <TextInput type="search" label={label} value={query} onChange={setQuery} />
            </div>
            <ItemList items={data} failed={failed} {...listProps} />
        </>
    )
}
