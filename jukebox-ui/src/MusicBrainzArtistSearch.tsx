import { useState, type FormEvent } from 'react'
import { artistPageUrl, searchMusicBrainzArtists } from './api/apiClient'
import { Button } from './components/Button'
import { CopyableText } from './components/CopyableText'
import { ItemList } from './components/ItemList'
import { ListRow } from './components/ListRow'
import { Spinner } from './components/Spinner'
import { TextInput } from './components/TextInput'
import { useFetched } from './hooks/useFetched'

import './MusicBrainzArtistSearch.css'

// An object rather than a string, so submitting the same name again retries a failed search
interface Search {
    name: string
}

const runSearch = async (search?: Search) =>
    search && searchMusicBrainzArtists(search.name)

interface MusicBrainzArtistSearchProps {
    name: string
    onNameChange: (name: string) => void
}

export const MusicBrainzArtistSearch = ({ name, onNameChange }: MusicBrainzArtistSearchProps) => {
    const [search, setSearch] = useState<Search>()
    const { data: artists, failed, loading } = useFetched(runSearch, search)

    const trimmedName = name.trim()

    const submit = (event: FormEvent) => {
        event.preventDefault()
        if (trimmedName) setSearch({ name: trimmedName })
    }

    return (
        <>
            <h2>Find an artist's MBID</h2>
            <form className="artistSearchForm" onSubmit={submit}>
                <TextInput type="search" label="Search MusicBrainz artists" value={name} onChange={onNameChange} />
                <Button type="submit" disabled={!trimmedName || loading}>Search</Button>
            </form>
            {loading
                ? <Spinner label="Searching MusicBrainz" />
                : <ItemList
                    items={artists}
                    failed={failed}
                    failedMessage="Couldn't search MusicBrainz. Wait a moment and try again."
                    emptyMessage="No artists found."
                    renderItem={({ id, name, country, disambiguation }) =>
                        <ListRow
                            title={name}
                            subtitle={[disambiguation, country].filter(Boolean).join(' · ')}
                            trailing={<CopyableText text={id} href={artistPageUrl(id)} />}
                        />
                    }
                />
            }
        </>
    )
}
