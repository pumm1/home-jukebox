import { useCallback, useEffect, useRef, useState } from 'react'
import { streamPathById, type TrackRes } from './api/client'
import { AlbumCover } from './components/AlbumCover'
import { IconButton } from './components/Button'

import './AudioPlayer.css'

const TRACK_CHANGE_DELAY_MS = 750

const formatSeconds = (totalSeconds: number): string => {
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = Math.floor(totalSeconds % 60)

    return `${minutes}:${String(seconds).padStart(2, '0')}`
}

interface SliderProps {
    label: string
    value: number
    max: number
    step?: number
    onChange: (value: number) => void
}

const Slider = ({ label, onChange, ...props }: SliderProps) =>
    <input
        type="range"
        className="slider"
        aria-label={label}
        min={0}
        onChange={e => onChange(Number(e.target.value))}
        {...props}
    />

export interface AudioPlayerProps {
    track?: TrackRes
    coverReleaseId?: string | null
    hasNext: boolean
    onNext: () => void
    isLooping: boolean
    onToggleLoop: () => void
    isShuffling: boolean
    onToggleShuffle: () => void
}

export const AudioPlayer = ({
    track,
    coverReleaseId,
    hasNext,
    onNext,
    isLooping,
    onToggleLoop,
    isShuffling,
    onToggleShuffle,
}: AudioPlayerProps) => {
    const audioRef = useRef<HTMLAudioElement>(null)

    const [playing, setPlaying] = useState(false)
    const [duration, setDuration] = useState(0)
    const [currentTime, setCurrentTime] = useState(0)
    const [volume, setVolume] = useState(0.5)
    const [muted, setMuted] = useState(false)

    const play = useCallback(async () => {
        try {
            await audioRef.current?.play()
        } catch (error) {
            console.error('Playback failed:', error)
        }
    }, [])

    const togglePlay = () => {
        if (playing) {
            audioRef.current?.pause()
        } else if (!track) {
            onNext()
        } else {
            play()
        }
    }

    const seek = (time: number) => {
        if (audioRef.current) audioRef.current.currentTime = time
    }

    const changeVolume = (value: number) => {
        setVolume(value)
        setMuted(false)
    }

    useEffect(() => {
        if (audioRef.current) audioRef.current.volume = volume
    }, [volume])

    useEffect(() => {
        const audio = audioRef.current
        if (!track || !audio) return

        audio.pause()
        // The same track can be queued twice in a row, and then the audio element doesn't reload by itself
        audio.currentTime = 0
        const timeout = setTimeout(play, TRACK_CHANGE_DELAY_MS)

        return () => clearTimeout(timeout)
    }, [track, play])

    return (
        <div className="audioPlayer">
            <audio
                ref={audioRef}
                muted={muted}
                src={track && streamPathById(track.id)}
                onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
                onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={onNext}
                onError={e => console.error('Audio loading failed:', e.currentTarget.error)}
            />

            <div className="playerTrack">
                {track && (
                    <>
                        <AlbumCover releaseId={coverReleaseId} />
                        <div className="playerTrackText">
                            <div className="playerTitle">{track.title}</div>
                            <div className="playerArtist">{track.artist_name}</div>
                        </div>
                    </>
                )}
            </div>

            <div className="playerControls">
                <IconButton
                    icon={playing ? 'pause' : 'play'}
                    label={playing ? 'Pause' : 'Play'}
                    size="large"
                    disabled={!track && !hasNext}
                    onClick={togglePlay}
                />
                <IconButton icon="skip" label="Next track" disabled={!hasNext} onClick={onNext} />
                <div className="playerSeek">
                    <span className="playerTime">{formatSeconds(currentTime)}</span>
                    <Slider label="Position" value={currentTime} max={duration} step={0.1} onChange={seek} />
                    <span className="playerTime">{formatSeconds(duration)}</span>
                </div>
                <IconButton icon="loop" label="Repeat" aria-pressed={isLooping} onClick={onToggleLoop} />
                <IconButton icon="shuffle" label="Shuffle" aria-pressed={isShuffling} onClick={onToggleShuffle} />
            </div>

            <div className="playerVolume">
                <IconButton
                    icon={muted ? 'muted' : 'mute'}
                    label="Mute"
                    aria-pressed={muted}
                    onClick={() => setMuted(!muted)}
                />
                <Slider label="Volume" value={muted ? 0 : volume} max={1} step={0.01} onChange={changeVolume} />
            </div>
        </div>
    )
}
