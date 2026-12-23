import { useState } from 'react'
import { listArtistReleases } from './api/apiClient'
import { listArtists, updateAlbumReleaseId, updateArtistMBID, type AlbumRes, type ArtistRes } from './api/client'
import { AlbumCover } from './components/AlbumCover'
import { Button } from './components/Button'
import { CopyableText } from './components/CopyableText'
import { ItemList } from './components/ItemList'
import { ListRow } from './components/ListRow'
import { SaveIdField } from './components/SaveIdField'
import { SegmentedControl, type SegmentOption } from './components/SegmentedControl'
import { SplitView } from './components/SplitView'
import { useFetched } from './hooks/useFetched'

import './Settings.css'

type MbidFilter = 'all' | 'set' | 'missing'

const mbidFilterOptions: SegmentOption<MbidFilter>[] = [
    { value: 'all', label: 'All' },
    { value: 'set', label: 'With MBID' },
    { value: 'missing', label: 'Without MBID' },
]

const listArtistsByFilter = (filter: MbidFilter) =>
    listArtists(filter === 'all' ? undefined : filter === 'set')

interface AlbumSettingProps {
    album: AlbumRes
}

const AlbumSetting = ({ album }: AlbumSettingProps) => {
    const [releaseId, setReleaseId] = useState(album.mb_release_id)

    const saveReleaseId = async (id: string) => {
        await updateAlbumReleaseId(album.id, id)
        setReleaseId(id)
    }

    return (
        <div className="albumSetting">
            <AlbumCover releaseId={releaseId} />
            <div className="albumSettingFields">
                <span>{album.title}</span>
                <SaveIdField label="Release group ID" savedId={releaseId} onSave={saveReleaseId} />
            </div>
        </div>
    )
}

interface ArtistSettingProps {
    artist: ArtistRes
    onListReleases: (mbid: string) => void
}

const ArtistSetting = ({ artist, onListReleases }: ArtistSettingProps) => {
    const [mbid, setMbid] = useState(artist.mbid)
    const [showAlbums, setShowAlbums] = useState(false)

    const saveMbid = async (id: string) => {
        await updateArtistMBID(artist.id, id)
        setMbid(id)
    }

    return (
        <article className="artistSetting">
            <h3>{artist.name}</h3>
            <SaveIdField label="Artist MBID" savedId={mbid} onSave={saveMbid} />
            <div className="artistSettingActions">
                <Button disabled={!mbid} onClick={() => mbid && onListReleases(mbid)}>List release groups</Button>
                <Button
                    disabled={artist.albums.length === 0}
                    aria-expanded={showAlbums}
                    onClick={() => setShowAlbums(!showAlbums)}
                >
                    {showAlbums ? 'Hide albums' : 'Show albums'}
                </Button>
            </div>
            {showAlbums && artist.albums.map(album => <AlbumSetting key={album.id} album={album} />)}
        </article>
    )
}

interface ReleaseGroupsProps {
    mbid: string
}

const ReleaseGroups = ({ mbid }: ReleaseGroupsProps) => {
    const { data, failed } = useFetched(listArtistReleases, mbid)

    return (
        <>
            <h2>Release groups</h2>
            {failed
                ? <p>Couldn't load release groups from MusicBrainz.</p>
                : <ItemList
                    items={data}
                    emptyMessage="No release groups found."
                    renderItem={release =>
                        <ListRow
                            title={release.title}
                            subtitle={release['first-release-date']}
                            trailing={<CopyableText text={release.id} />}
                        />
                    }
                />
            }
        </>
    )
}

const Settings = () => {
    const [filter, setFilter] = useState<MbidFilter>('all')
    const [releasesMbid, setReleasesMbid] = useState<string>()
    const { data: artists, failed } = useFetched(listArtistsByFilter, filter)

    return (
        <SplitView
            main={
                <>
                    <header className="settingsHeader">
                        <h2>Settings</h2>
                        <SegmentedControl
                            label="Filter artists"
                            options={mbidFilterOptions}
                            value={filter}
                            onChange={setFilter}
                        />
                    </header>
                    <ItemList
                        items={artists}
                        failed={failed}
                        emptyMessage="No artists match this filter."
                        renderItem={artist => <ArtistSetting artist={artist} onListReleases={setReleasesMbid} />}
                    />
                </>
            }
            detail={releasesMbid && <ReleaseGroups key={releasesMbid} mbid={releasesMbid} />}
            placeholder="List an artist's release groups to find album IDs."
        />
    )
}

export default Settings
