import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

const BAND_COUNT = 16
export const MAX_LEVEL = 8

const averageLevel = (frequencies: Uint8Array, band: number): number => {
    const start = Math.floor(band * frequencies.length / BAND_COUNT)
    const end = Math.floor((band + 1) * frequencies.length / BAND_COUNT)
    const values = frequencies.subarray(start, end)
    const average = values.reduce((sum, value) => sum + value, 0) / values.length

    return Math.round(average / 255 * MAX_LEVEL)
}

export const useAudioLevels = (audioRef: RefObject<HTMLAudioElement | null>) => {
    const contextRef = useRef<AudioContext | null>(null)
    const frameRef = useRef(0)
    const [levels, setLevels] = useState<number[]>(Array(BAND_COUNT).fill(0))

    // Browsers only allow audio contexts to start after a user gesture, so this runs on play, not on mount
    const startAnalysis = useCallback(async () => {
        if (!audioRef.current) return

        if (!contextRef.current) {
            const context = new AudioContext()
            const analyser = context.createAnalyser()
            analyser.fftSize = 256
            analyser.smoothingTimeConstant = 0.75

            context.createMediaElementSource(audioRef.current).connect(analyser)
            analyser.connect(context.destination)
            contextRef.current = context

            const frequencies = new Uint8Array(analyser.frequencyBinCount)
            const updateLevels = () => {
                analyser.getByteFrequencyData(frequencies)
                setLevels(Array.from({ length: BAND_COUNT }, (_, band) => averageLevel(frequencies, band)))
                frameRef.current = requestAnimationFrame(updateLevels)
            }
            updateLevels()
        }

        await contextRef.current.resume()
    }, [audioRef])

    useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

    return { levels, startAnalysis }
}
