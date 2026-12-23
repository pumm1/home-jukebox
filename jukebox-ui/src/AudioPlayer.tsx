import { useCallback, useEffect, useRef, useState } from 'react'
import { streamPathById, type TrackRes } from './api/client'
import { AlbumCover } from './components/AlbumCover'
import { IconButton } from './components/Button'
import { useAudioLevels } from './hooks/useAudioLevels'

import './AudioPlayer.css'

const TRACK_CHANGE_DELAY_MS = 750
const LEVEL_BARS = ' ▁▂▃▄▅▆▇█'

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

interface LevelMeterProps {
    levels: number[]
}

const LevelMeter = ({ levels }: LevelMeterProps) =>
    <div className="levelMeter" aria-hidden>
        {levels.map((level, band) => <span key={band}>{LEVEL_BARS[level]}</span>)}
    </div>

interface AudioPlayerProps {
    track?: TrackRes
    coverReleaseId?: string | null
}

export const AudioPlayer = ({ track, coverReleaseId }: AudioPlayerProps) => {
    const audioRef = useRef<HTMLAudioElement>(null)
    const { levels, startAnalysis } = useAudioLevels(audioRef)

    const [playing, setPlaying] = useState(false)
    const [duration, setDuration] = useState(0)
    const [currentTime, setCurrentTime] = useState(0)
    const [volume, setVolume] = useState(0.5)

    const play = useCallback(async () => {
        try {
            await startAnalysis()
            await audioRef.current?.play()
        } catch (error) {
            console.error('Playback failed:', error)
        }
    }, [startAnalysis])

    const togglePlay = () => {
        if (playing) {
            audioRef.current?.pause()
        } else {
            play()
        }
    }

    const seek = (time: number) => {
        if (audioRef.current) audioRef.current.currentTime = time
    }

    const changeVolume = (value: number) => {
        setVolume(value)
        if (audioRef.current) audioRef.current.volume = value
    }

    useEffect(() => {
        if (!track) return

        audioRef.current?.pause()
        const timeout = setTimeout(play, TRACK_CHANGE_DELAY_MS)

        return () => clearTimeout(timeout)
    }, [track, play])

    return (
        <div className="audioPlayer">
            {/* Without crossOrigin the level meter's audio context silences the stream */}
            <audio
                ref={audioRef}
                crossOrigin="anonymous"
                src={track && streamPathById(track.id)}
                onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
                onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={play}
                onError={e => console.error('Audio loading failed:', e.currentTarget.error)}
            />

            <div className="playerTrack">
                <AlbumCover releaseId={coverReleaseId} />
                <div className="playerTrackText">
                    <div className="playerTitle">{track?.title ?? 'Nothing playing'}</div>
                    <div className="playerArtist">{track?.artist_name}</div>
                </div>
            </div>

            <div className="playerControls">
                <IconButton
                    icon={playing ? 'pause' : 'play'}
                    label={playing ? 'Pause' : 'Play'}
                    size="large"
                    disabled={!track}
                    onClick={togglePlay}
                />
                <span className="playerTime">{formatSeconds(currentTime)}</span>
                <Slider label="Position" value={currentTime} max={duration} step={0.1} onChange={seek} />
                <span className="playerTime">{formatSeconds(duration)}</span>
            </div>

            <div className="playerVolume">
                <LevelMeter levels={levels} />
                <IconButton icon="mute" label="Mute" />
                <Slider label="Volume" value={volume} max={1} step={0.01} onChange={changeVolume} />
            </div>
        </div>
    )
}
