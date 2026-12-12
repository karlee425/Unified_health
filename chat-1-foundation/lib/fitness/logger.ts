import type { LoggerItem } from '@/components/fitness/session/types'
import type { LastTime, LoggedSet } from '@/lib/data/workouts'
import type { UnitPreference } from '@/lib/onboarding/options'
import { LOAD_STEP, toDisplay } from './load'
import { suggestNext } from './progression'
import type { PlanEntry } from './session'
import type { Exercise } from './types'

/** Turns stored kg numbers into what one logger card shows, in the user's unit. */
export function buildLoggerItem(
  entry: PlanEntry,
  exercise: Exercise | null,
  unit: UnitPreference,
  last: LastTime | undefined,
  saved: LoggedSet[]
): LoggerItem {
  const equipment = exercise?.equipment_required ?? 'machine'
  const step = LOAD_STEP[unit][equipment]
  const show = (kg: number | null) => (kg === null ? null : toDisplay(kg, unit, equipment))
  const lastSets = last?.sets.map((s) => ({ load: show(s.weight_kg), reps: s.reps, rir: s.rir })) ?? []

  return {
    entry,
    exercise,
    step,
    lastTime: last ? { date: last.date, sets: lastSets } : null,
    suggestion: suggestNext({
      repMin: entry.rep_min,
      repMax: entry.rep_max,
      targetSets: entry.target_sets,
      lastWorkingSets: lastSets,
      step,
    }),
    saved: saved
      .filter((s) => s.exercise_id === entry.exercise_id)
      .map((s) => ({ id: s.id, set_type: s.set_type, load: show(s.weight_kg), reps: s.reps, rir: s.rir })),
  }
}
