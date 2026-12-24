import { useEffect, useState } from 'react'

interface Settled<Arg, T> {
    arg?: Arg
    data?: T
    failed: boolean
}

interface Fetched<T> {
    data?: T
    failed: boolean
    loading: boolean
}

/**
 * Loads data whenever `arg` changes, keeping the previous data until the new data arrives.
 * `fetcher` must be a stable reference (e.g. a module-level function), or it refetches on every render.
 */
export const useFetched = <Arg, T>(fetcher: (arg: Arg) => Promise<T>, arg: Arg): Fetched<T> => {
    const [settled, setSettled] = useState<Settled<Arg, T>>({ failed: false })

    useEffect(() => {
        let outdated = false

        fetcher(arg)
            .then(data => {
                if (!outdated) setSettled({ arg, data, failed: false })
            })
            .catch(error => {
                console.error('Loading failed', error)
                if (!outdated) setSettled({ arg, failed: true })
            })

        return () => {
            outdated = true
        }
    }, [fetcher, arg])

    return { data: settled.data, failed: settled.failed, loading: settled.arg !== arg }
}
