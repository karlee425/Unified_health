import type { Equipment } from '@/lib/onboarding/options'
import type { Exercise } from './types'

export interface SwapCandidate {
  exercise: Exercise
  /** Secondary muscles shared with the planned exercise. */
  overlap: number
  /** False when it trains the same muscle with a different movement (fallback tier). */
  samePattern: boolean
}

/**
 * Substitutes for `target`: same primary muscle and movement pattern, using
 * equipment the user has. Ranked by shared secondary muscles; history is
 * applied afterwards by the caller. If nothing matches the pattern, falls back
 * to the same primary muscle so the list is never empty without reason.
 */
export function swapCandidates(
  target: Exercise,
  library: Exercise[],
  myEquipment: Equipment[],
  exclude: ReadonlySet<string> = new Set()
): SwapCandidate[] {
  const haveAll = myEquipment.length === 0
  const usable = library.filter(
    (e) =>
      e.id !== target.id &&
      !exclude.has(e.id) &&
      e.primary_muscle_group === target.primary_muscle_group &&
      (haveAll || myEquipment.includes(e.equipment_required))
  )

  const secondary = new Set(target.secondary_muscle_groups)
  const score = (e: Exercise) => e.secondary_muscle_groups.filter((m) => secondary.has(m)).length

  const samePattern = usable.filter((e) => e.movement_pattern === target.movement_pattern)
  const pool = samePattern.length > 0 ? samePattern : usable

  return pool
    .map((exercise) => ({
      exercise,
      overlap: score(exercise),
      samePattern: exercise.movement_pattern === target.movement_pattern,
    }))
    .sort((a, b) => b.overlap - a.overlap || a.exercise.name.localeCompare(b.exercise.name))
}

/** Stable re-sort that lifts exercises the user has done before within each overlap level. */
export function preferHistory<T extends SwapCandidate>(list: T[], hasHistory: (id: string) => boolean): T[] {
  return [...list].sort(
    (a, b) =>
      b.overlap - a.overlap ||
      Number(hasHistory(b.exercise.id)) - Number(hasHistory(a.exercise.id)) ||
      a.exercise.name.localeCompare(b.exercise.name)
  )
}
