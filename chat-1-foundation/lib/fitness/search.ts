import type { Equipment } from '@/lib/onboarding/options'
import type { Exercise } from './types'
import type { MuscleGroup } from './vocab'

export interface ExerciseFilter {
  query?: string
  muscles?: readonly MuscleGroup[]
  equipment?: readonly Equipment[]
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/**
 * Pure filter for the exercise library. Every word of the query must appear in
 * the name or one alias; muscles match the primary muscle only.
 */
export function filterExercises(exercises: readonly Exercise[], filter: ExerciseFilter): Exercise[] {
  const words = normalize(filter.query ?? '')
    .split(' ')
    .filter(Boolean)
  const muscles = filter.muscles?.length ? new Set(filter.muscles) : null
  const equipment = filter.equipment?.length ? new Set(filter.equipment) : null

  return exercises.filter((e) => {
    if (muscles && !muscles.has(e.primary_muscle_group)) return false
    if (equipment && !equipment.has(e.equipment_required)) return false
    if (words.length === 0) return true
    const haystacks = [e.name, ...e.aliases].map(normalize)
    return words.every((w) => haystacks.some((h) => h.includes(w)))
  })
}
