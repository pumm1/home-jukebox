import { clearQueue, removeFromQueue, type QueueItem } from './api/client'
import { Button, IconButton } from './components/Button'
import { ItemList } from './components/ItemList'
import { ListRow } from './components/ListRow'

import './Queue.css'

export interface QueueProps {
    items?: QueueItem[]
    failed: boolean
    currentPosition: number
    isPlaying: boolean
    isAdmin: boolean
    onPlay: (item: QueueItem) => void
    onChanged: () => void
}

export const Queue = ({ items, failed, currentPosition, isPlaying, isAdmin, onPlay, onChanged }: QueueProps) => {
    const change = async (action: () => Promise<void>) => {
        try {
            await action()
        } catch (error) {
            console.error('Changing the queue failed', error)
            alert("Couldn't change the queue")
        }
        onChanged()
    }

    const handleClear = () => {
        if (confirm('Clear the queue for everyone?')) change(clearQueue)
    }

    return (
        <section className="queue">
            <header className="queueHeader">
                <h2>Queue</h2>
                {isAdmin && <Button disabled={!items?.length} onClick={handleClear}>Clear queue</Button>}
            </header>
            <ItemList
                items={items}
                failed={failed}
                emptyMessage="The queue is empty. Add tracks from the library."
                renderItem={(item, index) => {
                    const isCurrent = item.position === currentPosition
                    const isNowPlaying = isCurrent && isPlaying

                    return (
                        <ListRow
                            leading={<span className={isNowPlaying ? 'queueNumber playing' : 'queueNumber'}>{index + 1}</span>}
                            title={item.track.title}
                            subtitle={
                                <>
                                    {isNowPlaying && <span className="nowPlaying">Now playing · </span>}
                                    {isCurrent && !isPlaying && 'Last played · '}
                                    {item.track.artist_name}
                                </>
                            }
                            selected={isNowPlaying}
                            onClick={() => onPlay(item)}
                            trailing={isAdmin && (
                                <IconButton
                                    icon="remove"
                                    label={`Remove ${item.track.title} from the queue`}
                                    onClick={() => change(() => removeFromQueue(item.id))}
                                />
                            )}
                        />
                    )
                }}
            />
        </section>
    )
}
