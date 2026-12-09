/*
 * Keeps every open tab on the same session.
 *
 * All tabs share one refresh cookie, so they share one server session. When a tab logs
 * out, the server ends that session and the other tabs' access tokens stop working on
 * their next request anyway (backEnd/middleware/auth.js). This channel makes it
 * immediate: the other tabs drop their session at once, without waiting for a request.
 * A login is announced too, so tabs that were showing the guest view pick up the session.
 *
 * Browsers without BroadcastChannel just skip the instant part; the server check still applies.
 */

export type AuthMessage = { type: 'logout' } | { type: 'login' }

const CHANNEL = 'algolens-auth'

const channel: BroadcastChannel | null =
  typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL)
// Node (tests, scripts) keeps the process alive while a channel is open; browsers have no unref.
;(channel as { unref?: () => void } | null)?.unref?.()

/** Tells the other tabs what happened. The sending tab does not receive its own message. */
export function announce(message: AuthMessage) {
  channel?.postMessage(message)
}

/** Listens for messages from the other tabs. Returns an unsubscribe function. */
export function onAuthMessage(fn: (message: AuthMessage) => void) {
  if (!channel) return () => {}
  const handler = (e: MessageEvent<AuthMessage>) => {
    if (e.data?.type === 'logout' || e.data?.type === 'login') fn(e.data)
  }
  channel.addEventListener('message', handler)
  return () => channel.removeEventListener('message', handler)
}
