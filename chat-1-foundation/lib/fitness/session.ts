import { z } from 'zod'
import { LIMITS, normalizeSupersets, repRangeIsOrdered, targetExerciseFields } from './program'

/**
 * A running session keeps its own copy of the plan (workout_sessions.planned_exercises).
 * An entry swapped mid-session remembers what was planned in original_exercise_id.
 */
export const planEntrySchema = targetExerciseFields
  .extend({ original_exercise_id: z.uuid().nullable().default(null) })
  .refine(...repRangeIsOrdered)

export type PlanEntry = z.infer<typeof planEntrySchema>

export const planSchema = z
  .array(planEntrySchema)
  .max(LIMITS.exercisesPerDay + 10)
  .refine((list) => new Set(list.map((t) => t.exercise_id)).size === list.length, {
    message: 'That exercise is already in this workout.',
  })

export function parsePlan(value: unknown): PlanEntry[] {
  if (!Array.isArray(value)) return []
  return normalizeSupersets(
    value
      .map((v) => planEntrySchema.safeParse(v))
      .flatMap((r) => (r.success ? [r.data] : []))
      .sort((a, b) => a.order - b.order)
      .filter((t, i, all) => all.findIndex((o) => o.exercise_id === t.exercise_id) === i)
      .map((t, i) => ({ ...t, order: i }))
  )
}

export const SET_TYPES = ['warmup', 'working', 'drop'] as const
export type SetType = (typeof SET_TYPES)[number]

export const setLogSchema = z.object({
  id: z.uuid(),
  session_id: z.uuid(),
  exercise_id: z.uuid(),
  set_number: z.int().min(1).max(99),
  set_type: z.enum(SET_TYPES),
  weight_kg: z.number().min(0).max(9999.99).nullable(),
  reps: z.int().min(0).max(200),
  rir: z.number().min(0).max(10).multipleOf(0.5).nullable(),
  original_exercise_id: z.uuid().nullable(),
})

export type SetLog = z.infer<typeof setLogSchema>

export const finishSchema = z.object({
  session_rpe: z.number().min(1).max(10).multipleOf(0.5).nullable(),
  notes: z
    .string()
    .trim()
    .max(2000, 'Keep notes under 2000 characters.')
    .transform((v) => (v === '' ? null : v)),
})
