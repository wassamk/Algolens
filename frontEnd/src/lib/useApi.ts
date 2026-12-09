import { useEffect, useState } from 'react'
import { ApiError } from './api'

export type ApiState<T> =
  | { status: 'loading'; data: undefined; error: undefined }
  | { status: 'success'; data: T; error: undefined }
  | { status: 'error'; data: undefined; error: ApiError }

/**
 * Runs an API call when the component mounts and again whenever `deps` change.
 * When it re-runs or unmounts, it aborts the previous call, so a late response
 * can't overwrite newer data. While `enabled` is false nothing is fetched and the
 * state stays as it is ('loading' at first), for example until the session is known.
 *
 *   const courses = useApi((signal) => getCourses({ signal }), [])
 */
export function useApi<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
  { enabled = true }: { enabled?: boolean } = {},
): ApiState<T> {
  const [state, setState] = useState<ApiState<T>>({ status: 'loading', data: undefined, error: undefined })

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    fetcher(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: 'success', data, error: undefined })
      },
      (err: unknown) => {
        if (controller.signal.aborted) return
        const error = err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', String(err))
        setState({ status: 'error', data: undefined, error })
      },
    )
    return () => controller.abort()
    // The caller owns the dependency list, as with useEffect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled])

  return state
}
