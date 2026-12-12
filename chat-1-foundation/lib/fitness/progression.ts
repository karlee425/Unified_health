/**
 * Suggested targets for the next session, from the progression rule:
 *
 * - Every working set at the top of the rep range: add the smallest load step
 *   and drop to the bottom of the range.
 * - Inside the range: keep the load and aim for one more rep per set.
 * - Below the range: step the load down and aim for the bottom of the range.
 * - No history: no suggestion; the screen just shows the rep range.
 *
 * Pure and unit-agnostic: loads are in the display unit and already rounded
 * to `step`. Phase 5 can scale the result by recovery without touching this.
 */

export interface PastSet {
  /** null for bodyweight-only sets. */
  load: number | null
  reps: number
}

export interface ProgressionInput {
  repMin: number
  repMax: number
  targetSets: number
  /** Working sets from the most recent session, in the order performed. */
  lastWorkingSets: PastSet[]
  /** Smallest load jump in the display unit. */
  step: number
}

export type ProgressionReason = 'add_load' | 'add_reps' | 'reduce_load' | 'add_difficulty' | 'none'

export interface Suggestion {
  reason: ProgressionReason
  /** One target per planned set. Empty when there is no history. */
  sets: PastSet[]
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function suggestNext(input: ProgressionInput): Suggestion {
  const { repMin, repMax, targetSets, lastWorkingSets, step } = input
  if (lastWorkingSets.length === 0 || targetSets < 1) return { reason: 'none', sets: [] }

  // The heaviest load used is the reference; lighter back-off sets don't drive it.
  const loads = lastWorkingSets.map((s) => s.load).filter((l): l is number => l !== null)
  const topLoad = loads.length > 0 ? Math.max(...loads) : null
  const atTop = lastWorkingSets.filter((s) => s.load === topLoad)

  const allAtTop = atTop.every((s) => s.reps >= repMax)
  const belowCount = atTop.filter((s) => s.reps < repMin).length
  const mostlyBelow = belowCount * 2 > atTop.length

  const repeat = (load: number | null, reps: number) =>
    Array.from({ length: targetSets }, () => ({ load, reps }))

  if (allAtTop) {
    if (topLoad === null) return { reason: 'add_difficulty', sets: repeat(null, repMax) }
    return { reason: 'add_load', sets: repeat(round(topLoad + step), repMin) }
  }

  if (mostlyBelow) {
    if (topLoad === null) return { reason: 'reduce_load', sets: repeat(null, repMin) }
    return { reason: 'reduce_load', sets: repeat(round(Math.max(0, topLoad - step)), repMin) }
  }

  // Inside the range: same load, one more rep per set, capped at the top.
  const sets = Array.from({ length: targetSets }, (_, i) => {
    const last = atTop[Math.min(i, atTop.length - 1)]
    return { load: topLoad, reps: clamp(last.reps + 1, repMin, repMax) }
  })
  return { reason: 'add_reps', sets }
}

const round = (n: number) => Math.round(n * 100) / 100

/** Short, neutral line shown above the sets. Never framed as a miss. */
export const REASON_TEXT: Record<ProgressionReason, string> = {
  add_load: 'You topped the range last time, so the load goes up a step.',
  add_reps: 'Same load as last time, aiming for one more rep per set.',
  reduce_load: 'A step lighter this time to land back in the range.',
  add_difficulty: 'You topped the range. Try a harder variation or add a little load.',
  none: '',
}
