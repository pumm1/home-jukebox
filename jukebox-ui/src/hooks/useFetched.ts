import { useEffect, useState } from 'react'

interface Fetched<T> {
    data?: T
    failed: boolean
}

/**
 * Loads data whenever `arg` changes, keeping the previous data until the new data arrives.
 * `fetcher` must be a stable reference (e.g. a module-level function), or it refetches on every render.
 */
export const useFetched = <Arg, T>(fetcher: (arg: Arg) => Promise<T>, arg: Arg): Fetched<T> => {
    const [state, setState] = useState<Fetched<T>>({ failed: false })

    useEffect(() => {
        let outdated = false

        fetcher(arg)
            .then(data => {
                if (!outdated) setState({ data, failed: false })
            })
            .catch(error => {
                console.error('Loading failed', error)
                if (!outdated) setState({ failed: true })
            })

        return () => {
            outdated = true
        }
    }, [fetcher, arg])

    return state
}
