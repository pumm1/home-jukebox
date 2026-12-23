import { useEffect, useRef, useState } from "react";
import { streamPathById, type TrackRes } from "./api/client";

import './AudioPlayer.css'
import { MuteIcon, PauseIcon, PlayIcon } from "./Common";


const formatSeconds = (duration: number): string => {
    const durationMin = Math.floor(duration / 60)
    const durationSec = Math.floor(duration - durationMin * 60)
    const durSecFmt = durationSec < 10 ? `0${durationSec}` : `${durationSec}`

    return `${durationMin}:${durSecFmt}`
}

interface AudioPlayerProps {
    track?: TrackRes
}

export const AudioPlayer = ({ track }: AudioPlayerProps) => {
    const audioRef = useRef<HTMLAudioElement>(null)
    const [playing, setPlaying] = useState(false)

    const [duration, setDuration] = useState(0)
    const [currentTime, setCurrentTime] = useState(0)
    const [volume, setVolume] = useState(0.5);
    const src = track !== undefined ? streamPathById(track.id) : undefined

    const audioContextRef = useRef<AudioContext | null>(null)
    const analyserRef = useRef<AnalyserNode | null>(null)
    const frameRef = useRef<number>(0)

    const [levels, setLevels] = useState<number[]>(Array(16).fill(0))

    const setupAudioAnalysis = () => {
        const audio = audioRef.current;
        if (!audio) return;

        if (!audioContextRef.current) {
            const ctx = new AudioContext();
            const analyser = ctx.createAnalyser();

            analyser.fftSize = 256;
            analyser.smoothingTimeConstant = 0.75;

            const source = ctx.createMediaElementSource(audio);

            source.connect(analyser);
            analyser.connect(ctx.destination);

            audioContextRef.current = ctx;
            analyserRef.current = analyser;

            const data = new Uint8Array(analyser.frequencyBinCount);

            const draw = () => {
                analyser.getByteFrequencyData(data);

                const count = 16;
                const next = Array.from({ length: count }, (_, i) => {
                    const start = Math.floor(i * data.length / count);
                    const end = Math.floor((i + 1) * data.length / count);

                    let sum = 0;
                    for (let j = start; j < end; j++) sum += data[j];

                    return Math.round(sum / Math.max(1, end - start) / 255 * 8);
                });

                setLevels(next);
                frameRef.current = requestAnimationFrame(draw);
            };

            draw();
        }
    }

    const playAudio = async () => {
        setupAudioAnalysis();

        await audioContextRef.current?.resume();
        await audioRef.current?.play();

        setPlaying(true);
    }

    const togglePlay = async () => {
        const audio = audioRef.current;
        if (!audio) return;

        try {
            if (audio.paused) {
                await playAudio();
            } else {
                audio.pause();
                setPlaying(false);
            }
        } catch (error) {
            console.error("Playback failed:", error);
            setPlaying(false);
        }
    }

    useEffect(() => {
        if (track !== undefined) {
            audioRef.current.pause()
            setTimeout(() => {
                playAudio().then(() => setPlaying(true))
            }, 750)
        }
    }, [track])

    const trackTime = formatSeconds(duration)
    const trackCurrentTime = formatSeconds(currentTime)


    return (
        <div className="audioPlayer">
            <div className="trackInfo">
                {track && (
                    <>
                        <div className="playerTrack">{track.title}</div>
                        {!!track.artist_name && (
                            <div className="playerArtist">
                                {track.artist_name}
                            </div>
                        )}
                    </>
                )}
            </div>

            <audio
                ref={audioRef}
                crossOrigin="anonymous"
                src={src}
                onLoadedMetadata={() => {
                    setDuration(audioRef.current?.duration ?? 0);
                }}
                onTimeUpdate={() => {
                    setCurrentTime(audioRef.current?.currentTime ?? 0);
                }}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => playAudio()}
                onError={() => {
                    console.error("Audio loading failed:", audioRef.current?.error);
                }}
            />

            <div className="playerControls">
                <button onClick={togglePlay}>
                    {playing ? <PauseIcon /> : <PlayIcon />}
                </button>

                <div className="visualizerSlot">
                    <input
                        type="range"
                        min={0}
                        max={duration || 0}
                        value={currentTime}
                        onChange={(e) => {
                            if (audioRef.current) {
                                audioRef.current.currentTime = Number(e.target.value);
                            }
                        }}
                    />
                    <>
                    {trackCurrentTime} / {trackTime}
                </>
                </div>
            </div>
            <div className="playerControls">
                <button><MuteIcon /></button>
                <div className="visualizerSlot">
                    <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={volume}
                        onChange={(e) => {
                            const value = Number(e.target.value);
                            setVolume(value);

                            if (audioRef.current) {
                                audioRef.current.volume = value;
                            }
                        }}
                    />
                </div>
            </div>

            <div className="visualizerSlot">
                <div className="ascii-meter" aria-label="Audio frequency meter">
                    {levels.map((level, i) => (
                        <span style={{ "margin": "0 4px" }} key={i}>{"▁▂▃▄▅▆▇█"[level]}</span>
                    ))}
                </div>
            </div>
        </div>
    )
}
