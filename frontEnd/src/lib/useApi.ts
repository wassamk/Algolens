import { useEffect, useState } from 'react'
import { api, ApiError } from './api'

export type ApiState<T> = { data?: T; error?: string; loading: boolean }

// Loads a GET endpoint once per path; aborts if the component unmounts first.
export function useApi<T>(path: string): ApiState<T> {
  const [state, setState] = useState<ApiState<T>>({ loading: true })

  useEffect(() => {
    const ctrl = new AbortController()
    api<T>(path, { signal: ctrl.signal })
      .then((data) => setState({ data, loading: false }))
      .catch((err) => {
        if (ctrl.signal.aborted) return
        setState({
          loading: false,
          error: err instanceof ApiError ? err.message : 'Could not reach the server.',
        })
      })
    return () => ctrl.abort()
  }, [path])

  return state
}
