import { useCallback, useEffect, useState } from 'react'
import { getQueue, type QueueItem, type TrackRes } from '../api/client'

const QUEUE_REFRESH_MS = 5000
const POSITION_KEY = 'queue_position'
const LOOP_KEY = 'queue_loop'

/**
 * The queue is shared by everyone, but each device keeps its own position in it,
 * so skipping on one device doesn't affect the others.
 */
export const usePlayback = () => {
    const [track, setTrack] = useState<TrackRes>()
    /** The library list the track was started from. It plays to the end before the queue continues. */
    const [trackList, setTrackList] = useState<TrackRes[]>([])
    const [isPlayingFromQueue, setIsPlayingFromQueue] = useState(false)
    const [queue, setQueue] = useState<QueueItem[]>()
    const [queueFailed, setQueueFailed] = useState(false)
    const [queuePosition, setQueuePosition] = useState(Number(localStorage.getItem(POSITION_KEY)) || 0)
    const [isLooping, setIsLooping] = useState(localStorage.getItem(LOOP_KEY) === 'true')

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
        setIsPlayingFromQueue(false)
    }

    const playQueueItem = (item: QueueItem) => {
        setTrack(item.track)
        setTrackList([])
        setIsPlayingFromQueue(true)
        setQueuePosition(item.position)
        localStorage.setItem(POSITION_KEY, String(item.position))
    }

    const toggleLoop = () => {
        setIsLooping(!isLooping)
        localStorage.setItem(LOOP_KEY, String(!isLooping))
    }

    const currentIndex = trackList.findIndex(({ id }) => id === track?.id)
    const nextInList = currentIndex >= 0 ? trackList[currentIndex + 1] : undefined

    const findNextInQueue = (items: QueueItem[]): QueueItem | undefined =>
        items.find(item => item.position > queuePosition) ?? (isLooping ? items[0] : undefined)

    const playNext = async () => {
        if (nextInList) {
            setTrack(nextInList)
            return
        }

        const next = findNextInQueue(await refreshQueue())
        if (next) playQueueItem(next)
    }

    return {
        track,
        playTrack,
        isPlayingFromQueue,
        queue,
        queueFailed,
        queuePosition,
        hasNext: !!nextInList || (!!queue && !!findNextInQueue(queue)),
        isLooping,
        toggleLoop,
        refreshQueue,
        playQueueItem,
        playNext,
    }
}
