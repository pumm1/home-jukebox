import { useCallback, useEffect, useState } from 'react'
import { getQueue, type QueueItem, type TrackRes } from '../api/client'

const QUEUE_REFRESH_MS = 5000
const POSITION_KEY = 'queue_position'
const LOOP_KEY = 'queue_loop'
const SHUFFLE_KEY = 'shuffle'

const pickRandom = <T,>(items: T[]): T | undefined => items[Math.floor(Math.random() * items.length)]

/** Playing something again means that a new round has started */
const addPlayed = (playedIds: number[], id: number): number[] =>
    playedIds.includes(id) ? [id] : [...playedIds, id]

/**
 * The queue is shared by everyone, but each device keeps its own position in it,
 * so skipping on one device doesn't affect the others.
 */
export const usePlayback = () => {
    const [track, setTrack] = useState<TrackRes>()
    /** The library list the track was started from. It repeats when looping, otherwise the queue continues after it. */
    const [trackList, setTrackList] = useState<TrackRes[]>([])
    const [isPlayingFromQueue, setIsPlayingFromQueue] = useState(false)
    const [queue, setQueue] = useState<QueueItem[]>()
    const [queueFailed, setQueueFailed] = useState(false)
    const [queuePosition, setQueuePosition] = useState(Number(localStorage.getItem(POSITION_KEY)) || 0)
    const [isLooping, setIsLooping] = useState(localStorage.getItem(LOOP_KEY) === 'true')
    const [isShuffling, setIsShuffling] = useState(localStorage.getItem(SHUFFLE_KEY) === 'true')
    /** Shuffling plays everything once before repeating anything */
    const [playedTrackIds, setPlayedTrackIds] = useState<number[]>([])
    const [playedQueueIds, setPlayedQueueIds] = useState<number[]>([])

    const refreshQueue = useCallback(async (): Promise<QueueItem[]> => {
        try {
            const items = await getQueue()
            setQueue(items)
            setQueueFailed(false)
            return items
        } catch (error) {
            console.error('Loading the queue failed', error)
            setQueueFailed(true)
            return []
        }
    }, [])

    useEffect(() => {
        const initialRefresh = setTimeout(refreshQueue)
        const interval = setInterval(refreshQueue, QUEUE_REFRESH_MS)

        return () => {
            clearTimeout(initialRefresh)
            clearInterval(interval)
        }
    }, [refreshQueue])

    const playTrack = (libraryTrack: TrackRes, tracks: TrackRes[]) => {
        setTrack(libraryTrack)
        setTrackList(tracks)
        setPlayedTrackIds([libraryTrack.id])
        setIsPlayingFromQueue(false)
    }

    const startQueueItem = (item: QueueItem, playedIds: number[]) => {
        setTrack(item.track)
        setTrackList([])
        setIsPlayingFromQueue(true)
        setPlayedQueueIds(playedIds)
        setQueuePosition(item.position)
        localStorage.setItem(POSITION_KEY, String(item.position))
    }

    const playQueueItem = (item: QueueItem) => startQueueItem(item, [item.id])

    const toggleLoop = () => {
        setIsLooping(!isLooping)
        localStorage.setItem(LOOP_KEY, String(!isLooping))
    }

    const toggleShuffle = () => {
        setIsShuffling(!isShuffling)
        localStorage.setItem(SHUFFLE_KEY, String(!isShuffling))
    }

    const shuffleCandidates = <T extends { id: number }>(items: T[], playedIds: number[]): T[] => {
        const unplayed = items.filter(({ id }) => !playedIds.includes(id))
        if (unplayed.length > 0 || !isLooping) return unplayed

        const allButLatest = items.filter(({ id }) => id !== playedIds.at(-1))
        return allButLatest.length > 0 ? allButLatest : items
    }

    const orderedCandidates = <T,>(items: T[], next: T | undefined): T[] => {
        if (next) return [next]
        return isLooping ? items.slice(0, 1) : []
    }

    const currentIndex = trackList.findIndex(({ id }) => id === track?.id)
    const listCandidates = isShuffling
        ? shuffleCandidates(trackList, playedTrackIds)
        : orderedCandidates(trackList, trackList[currentIndex + 1])

    const queueCandidates = (items: QueueItem[]): QueueItem[] => isShuffling
        ? shuffleCandidates(items, playedQueueIds)
        : orderedCandidates(items, items.find(item => item.position > queuePosition))

    const playNext = async () => {
        const nextInList = pickRandom(listCandidates)
        if (nextInList) {
            // A copy, so that repeating a list of one track also restarts it
            setTrack({ ...nextInList })
            setPlayedTrackIds(addPlayed(playedTrackIds, nextInList.id))
            return
        }

        const nextInQueue = pickRandom(queueCandidates(await refreshQueue()))
        if (nextInQueue) startQueueItem(nextInQueue, addPlayed(playedQueueIds, nextInQueue.id))
    }

    return {
        track,
        playTrack,
        isPlayingFromQueue,
        queue,
        queueFailed,
        queuePosition,
        hasNext: listCandidates.length > 0 || (!!queue && queueCandidates(queue).length > 0),
        isLooping,
        toggleLoop,
        isShuffling,
        toggleShuffle,
        refreshQueue,
        playQueueItem,
        playNext,
    }
}
