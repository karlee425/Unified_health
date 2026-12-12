import type { SetLog } from '@/lib/fitness/session'

/**
 * Sets that didn't reach the server yet, kept on the phone so a dropped
 * connection at the gym never loses them. Keyed by set id, so retries are safe.
 * `load` is the number as typed, in the user's unit, for redrawing the row.
 */
export interface QueuedSet {
  payload: SetLog
  load: string
}

const key = (sessionId: string) => `uw:pending-sets:${sessionId}`

export function readQueue(sessionId: string): QueuedSet[] {
  try {
    const raw = localStorage.getItem(key(sessionId))
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as QueuedSet[]).filter((q) => q && q.payload) : []
  } catch {
    return []
  }
}

function write(sessionId: string, items: QueuedSet[]) {
  try {
    if (items.length === 0) localStorage.removeItem(key(sessionId))
    else localStorage.setItem(key(sessionId), JSON.stringify(items))
  } catch {
    // Storage full or blocked (private mode): the in-memory retry still runs.
  }
}

export function enqueue(sessionId: string, item: QueuedSet) {
  write(sessionId, [...readQueue(sessionId).filter((q) => q.payload.id !== item.payload.id), item])
}

export function dequeue(sessionId: string, id: string) {
  write(
    sessionId,
    readQueue(sessionId).filter((q) => q.payload.id !== id),
  )
}
