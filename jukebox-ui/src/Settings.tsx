import { useCallback, useState } from 'react'
import { listArtistReleases } from './api/apiClient'
import { listArtists, searchTracks, updateAlbumReleaseId, updateArtistMBID, updateTrackTitle } from './api/client'
import type { AlbumRes, ArtistRes, TrackRes } from './api/client'
import { AlbumCover } from './components/AlbumCover'
import { Button, IconButton } from './components/Button'
import { CopyableText } from './components/CopyableText'
import { ItemList } from './components/ItemList'
import { ListRow } from './components/ListRow'
import { SaveIdField } from './components/SaveIdField'
import { SearchableList } from './components/SearchableList'
import { SegmentedControl, type SegmentOption } from './components/SegmentedControl'
import { SplitView } from './components/SplitView'
import { TextInput } from './components/TextInput'
import { useFetched } from './hooks/useFetched'
import { MusicBrainzArtistSearch } from './MusicBrainzArtistSearch'

import './Settings.css'

type Section = 'artists' | 'tracks'

const sectionOptions: SegmentOption<Section>[] = [
    { value: 'artists', label: 'Artists' },
    { value: 'tracks', label: 'Tracks' },
]

type MbidFilter = 'all' | 'set' | 'missing'

const mbidFilterOptions: SegmentOption<MbidFilter>[] = [
    { value: 'all', label: 'All' },
    { value: 'set', label: 'With MBID' },
    { value: 'missing', label: 'Without MBID' },
]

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
    onFindMbid: (artistName: string) => void
}

const ArtistSetting = ({ artist, onListReleases, onFindMbid }: ArtistSettingProps) => {
    const [mbid, setMbid] = useState(artist.mbid)
    const [showAlbums, setShowAlbums] = useState(false)

    const saveMbid = async (id: string) => {
        await updateArtistMBID(artist.id, id)
        setMbid(id)
    }

    return (
        <article className="artistSetting">
            <header className="artistSettingHeader">
                <h3>{artist.name}</h3>
                <IconButton
                    icon="search"
                    label={`Find MBID for ${artist.name}`}
                    onClick={() => onFindMbid(artist.name)}
                />
            </header>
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
    onClose: () => void
}

const ReleaseGroups = ({ mbid, onClose }: ReleaseGroupsProps) => {
    const { data, failed } = useFetched(listArtistReleases, mbid)

    return (
        <>
            <header className="settingsHeader">
                <h2>Release groups</h2>
                <Button onClick={onClose}>Back to artist search</Button>
            </header>
            <ItemList
                items={data}
                failed={failed}
                failedMessage="Couldn't load release groups from MusicBrainz."
                emptyMessage="No release groups found."
                renderItem={release =>
                    <ListRow
                        title={release.title}
                        subtitle={release['first-release-date']}
                        trailing={<CopyableText text={release.id} />}
                    />
                }
            />
        </>
    )
}

interface TrackSettingProps {
    track: TrackRes
}

const TrackSetting = ({ track }: TrackSettingProps) => {
    const [savedTitle, setSavedTitle] = useState(track.title)
    const [draft, setDraft] = useState(track.title)
    const [isSaving, setIsSaving] = useState(false)
    const [failed, setFailed] = useState(false)

    const title = draft.trim()

    const save = async (event: React.SubmitEvent) => {
        event.preventDefault()
        setIsSaving(true)
        setFailed(false)
        try {
            await updateTrackTitle(track.id, title)
            setSavedTitle(title)
            setDraft(title)
        } catch (error) {
            console.error('Saving the track name failed', error)
            setFailed(true)
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <form className="trackSetting" onSubmit={save}>
            <div className="trackSettingField">
                <TextInput label="Track name" value={draft} disabled={isSaving} onChange={setDraft} />
                <Button type="submit" disabled={isSaving || !title || title === savedTitle}>
                    {isSaving ? 'Saving…' : 'Save'}
                </Button>
            </div>
            <span className="trackSettingInfo">
                {[track.artist_name, track.album_name].filter(Boolean).join(' · ')}
            </span>
            {failed && <span className="trackSettingError" role="alert">Couldn't save this name.</span>}
        </form>
    )
}

interface SettingsSectionProps {
    heading: React.ReactNode
}

const TrackSettings = ({ heading }: SettingsSectionProps) =>
    <SplitView
        main={
            <SearchableList
                header={<header className="settingsHeader">{heading}</header>}
                label="Search tracks"
                emptyMessage="No tracks found."
                search={searchTracks}
                renderItem={track => <TrackSetting track={track} />}
            />
        }
        placeholder="Edited names are only used in the jukebox. Files are not renamed."
    />

const ArtistSettings = ({ heading }: SettingsSectionProps) => {
    const [filter, setFilter] = useState<MbidFilter>('all')
    const [releasesMbid, setReleasesMbid] = useState<string>()
    const [searchName, setSearchName] = useState('')
    const search = useCallback(
        (query: string) => listArtists(query, filter === 'all' ? undefined : filter === 'set'),
        [filter],
    )

    const closeReleases = () => setReleasesMbid(undefined)

    const findMbid = (artistName: string) => {
        setSearchName(artistName)
        closeReleases()
    }

    return (
        <SplitView
            main={
                <SearchableList
                    header={
                        <header className="settingsHeader">
                            {heading}
                            <SegmentedControl
                                label="Filter artists"
                                options={mbidFilterOptions}
                                value={filter}
                                onChange={setFilter}
                            />
                        </header>
                    }
                    label="Search artists"
                    emptyMessage="No artists found."
                    search={search}
                    renderItem={artist =>
                        <ArtistSetting artist={artist} onListReleases={setReleasesMbid} onFindMbid={findMbid} />
                    }
                />
            }
            detail={releasesMbid
                ? <ReleaseGroups key={releasesMbid} mbid={releasesMbid} onClose={closeReleases} />
                : <MusicBrainzArtistSearch name={searchName} onNameChange={setSearchName} />
            }
        />
    )
}

const Settings = () => {
    const [section, setSection] = useState<Section>('artists')
    const heading = (
        <div className="settingsHeading">
            <h2>Settings</h2>
            <SegmentedControl label="Settings section" options={sectionOptions} value={section} onChange={setSection} />
        </div>
    )

    return section === 'artists'
        ? <ArtistSettings heading={heading} />
        : <TrackSettings heading={heading} />
}

export default Settings
