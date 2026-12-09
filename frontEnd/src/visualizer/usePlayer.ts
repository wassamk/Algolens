import { useCallback, useEffect, useState } from 'react'

/** Speeds offered in the player; the same values the backend accepts for User.animation_speed. */
export const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 4] as const
export type Speed = (typeof SPEEDS)[number]

/** Time between steps at 1× speed. */
const BASE_DELAY_MS = 700

/**
 * Playback state for one replay: the current step, play/pause and speed.
 * Remount the player (change its `key`) when the trace changes, so it starts at step 0.
 */
export function usePlayer(stepCount: number, { autoPlay = false, initialSpeed = 1 }: { autoPlay?: boolean; initialSpeed?: Speed } = {}) {
  const last = Math.max(0, stepCount - 1)
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(autoPlay)
  const [speed, setSpeed] = useState<Speed>(initialSpeed)
  const atEnd = index >= last
  const isPlaying = playing && !atEnd

  useEffect(() => {
    if (!isPlaying) return
    const t = window.setTimeout(() => setIndex((i) => Math.min(i + 1, last)), BASE_DELAY_MS / speed)
    return () => window.clearTimeout(t)
  }, [isPlaying, index, last, speed])

  /** Jump to a step and pause. */
  const go = useCallback(
    (i: number) => {
      setPlaying(false)
      setIndex(Math.max(0, Math.min(i, last)))
    },
    [last],
  )

  /** Move by a number of steps from the current one and pause. Safe for rapid repeats (key auto-repeat). */
  const stepBy = useCallback(
    (delta: number) => {
      setPlaying(false)
      setIndex((i) => Math.max(0, Math.min(i + delta, last)))
    },
    [last],
  )

  /** Play, pause, or replay from the start once the end is reached. */
  const toggle = useCallback(() => {
    if (atEnd) {
      setIndex(0)
      setPlaying(true)
    } else {
      setPlaying((p) => !p)
    }
  }, [atEnd])

  return { index, last, atEnd, isPlaying, speed, setSpeed, go, stepBy, toggle }
}

export type Player = ReturnType<typeof usePlayer>
