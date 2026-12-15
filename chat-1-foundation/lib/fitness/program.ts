import { z } from 'zod'
import { PRIMARY_GOALS } from '@/lib/onboarding/options'

/**
 * Program Builder shapes. program_workouts.target_exercises is JSONB, so this
 * schema is the only thing that keeps its contents consistent.
 */

export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const

/** day_index for a date: 0 = Monday ... 6 = Sunday (matches the DB check). */
export function weekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7
}

export const SPLIT_TYPES = ['full_body', 'upper_lower', 'push_pull_legs', 'body_part', 'custom'] as const
export type SplitType = (typeof SPLIT_TYPES)[number]

export const SPLIT_LABELS: Record<SplitType, string> = {
  full_body: 'Full body',
  upper_lower: 'Upper / lower',
  push_pull_legs: 'Push / pull / legs',
  body_part: 'Body part split',
  custom: 'Custom',
}

export const LIMITS = {
  sets: { min: 1, max: 10 },
  reps: { min: 1, max: 50 },
  rir: { min: 0, max: 5 },
  restSec: { min: 0, max: 600 },
  exercisesPerDay: 20,
} as const

export const DEFAULT_TARGET = {
  target_sets: 3,
  rep_min: 8,
  rep_max: 12,
  rir_target: 2,
  rest_sec: 120,
} as const

/** Superset letters. Two neighbouring exercises with the same letter are done back to back. */
export const SUPERSET_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] as const
export type SupersetLabel = (typeof SUPERSET_LABELS)[number]

export const targetExerciseFields = z.object({
  exercise_id: z.uuid(),
  order: z.int().min(0),
  target_sets: z.int().min(LIMITS.sets.min).max(LIMITS.sets.max),
  rep_min: z.int().min(LIMITS.reps.min).max(LIMITS.reps.max),
  rep_max: z.int().min(LIMITS.reps.min).max(LIMITS.reps.max),
  rir_target: z.number().min(LIMITS.rir.min).max(LIMITS.rir.max).multipleOf(0.5).nullable(),
  rest_sec: z.int().min(LIMITS.restSec.min).max(LIMITS.restSec.max),
  superset: z.enum(SUPERSET_LABELS).nullable().optional(),
})

export const repRangeIsOrdered: [
  (t: { rep_min: number; rep_max: number }) => boolean,
  { message: string; path: PropertyKey[] },
] = [
  (t) => t.rep_max >= t.rep_min,
  { message: 'The top of the rep range needs to be at least the bottom.', path: ['rep_max'] },
]

export const targetExerciseSchema = targetExerciseFields.refine(...repRangeIsOrdered)

export type TargetExercise = z.infer<typeof targetExerciseSchema>

export const targetExercisesSchema = z
  .array(targetExerciseSchema)
  .max(LIMITS.exercisesPerDay, `A day can hold up to ${LIMITS.exercisesPerDay} exercises.`)
  .refine((list) => new Set(list.map((t) => t.order)).size === list.length, {
    message: 'Each exercise needs its own position.',
  })
  .refine((list) => new Set(list.map((t) => t.exercise_id)).size === list.length, {
    message: 'Each exercise can appear once per day.',
  })

/**
 * Keeps a superset only where exactly two neighbouring exercises share a
 * letter, and re-letters them A, B, C in order. Anything else (a lone letter
 * after an edit, three in a row) is cleared, so the logger never shows a
 * half pair.
 */
export function normalizeSupersets<T extends { superset?: SupersetLabel | null }>(list: T[]): T[] {
  const out = list.map((t) => ({ ...t, superset: null as SupersetLabel | null }))
  let next = 0
  for (let i = 0; i < list.length - 1; i++) {
    const label = list[i].superset
    if (!label || list[i + 1].superset !== label) continue
    const count = list.filter((t) => t.superset === label).length
    if (count !== 2 || next >= SUPERSET_LABELS.length) continue
    out[i].superset = out[i + 1].superset = SUPERSET_LABELS[next++]
    i++
  }
  return out
}

/** Reads stored JSONB defensively: bad rows are dropped, order is normalised. */
export function parseTargets(value: unknown): TargetExercise[] {
  if (!Array.isArray(value)) return []
  return normalizeSupersets(
    value
      .map((v) => targetExerciseSchema.safeParse(v))
      .flatMap((r) => (r.success ? [r.data] : []))
      .sort((a, b) => a.order - b.order)
      .filter((t, i, all) => all.findIndex((o) => o.exercise_id === t.exercise_id) === i)
      .map((t, i) => ({ ...t, order: i }))
  )
}

export const programDetailsSchema = z.object({
  name: z.string().trim().min(1, 'Give the program a name.').max(80, 'Keep the name under 80 characters.'),
  goal: z.enum(PRIMARY_GOALS).nullable(),
  split_type: z.enum(SPLIT_TYPES).nullable(),
})

export const programDaySchema = z.object({
  day_index: z.int().min(0).max(6),
  name: z
    .string()
    .trim()
    .min(1, 'Give the day a name, like Lower A.')
    .max(60, 'Keep the name under 60 characters.'),
})
