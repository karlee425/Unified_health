import { z } from 'zod'
import { PLANNED_RUN_KINDS } from '@/lib/fitness/runs'
import { EQUIPMENT, PRIMARY_GOALS } from '@/lib/onboarding/options'

/**
 * Personal trainer questionnaire. These lists must match the CHECK
 * constraints in supabase/migrations/20261214000000_personal_trainer.sql.
 */

export const EXPERIENCE_LEVELS = ['beginner', 'intermediate', 'advanced'] as const
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number]

export const EMPHASES = ['balanced', 'glutes', 'lower', 'upper'] as const
export type Emphasis = (typeof EMPHASES)[number]

export const SESSION_MINUTES = [30, 45, 60, 75, 90] as const
export type SessionMinutes = (typeof SESSION_MINUTES)[number]

export const TRAINING_DAYS = { min: 2, max: 6 } as const

export const EXPERIENCE_OPTIONS: ReadonlyArray<{ value: ExperienceLevel; label: string; description: string }> = [
  { value: 'beginner', label: 'New to lifting', description: 'Less than a year of regular strength training' },
  { value: 'intermediate', label: 'Some experience', description: 'One to three years, comfortable with the main lifts' },
  { value: 'advanced', label: 'Experienced', description: 'Three years or more of consistent, structured training' },
]

export const EMPHASIS_OPTIONS: ReadonlyArray<{ value: Emphasis; label: string; description: string }> = [
  { value: 'balanced', label: 'Balanced', description: 'Even work across the whole body' },
  { value: 'glutes', label: 'Glutes', description: 'Extra glute work on lower-body days' },
  { value: 'lower', label: 'Legs', description: 'Extra quad, hamstring and glute volume' },
  { value: 'upper', label: 'Upper body', description: 'Extra shoulder, back and arm volume' },
]

export const SESSION_OPTIONS = SESSION_MINUTES.map((m) => ({ value: String(m) as `${SessionMinutes}`, label: `${m} min` }))

export const plannedRunSchema = z.object({
  day_index: z.int().min(0).max(6),
  kind: z.enum(PLANNED_RUN_KINDS),
})
export type PlannedRun = z.infer<typeof plannedRunSchema>

export const runScheduleSchema = z
  .array(plannedRunSchema)
  .max(7)
  .refine((r) => new Set(r.map((x) => x.day_index)).size === r.length, 'One run a day at most.')
  .transform((r) => [...r].sort((a, b) => a.day_index - b.day_index))

export const trainerInputSchema = z
  .object({
    goal: z.enum(PRIMARY_GOALS, 'Pick a goal.'),
    experience: z.enum(EXPERIENCE_LEVELS, 'Pick how much lifting experience you have.'),
    emphasis: z.enum(EMPHASES, 'Pick a focus.'),
    session_minutes: z.literal(SESSION_MINUTES, 'Pick how long you have per session.'),
    training_days: z
      .array(z.int().min(0).max(6))
      .min(TRAINING_DAYS.min, `Pick at least ${TRAINING_DAYS.min} days to train.`)
      .max(TRAINING_DAYS.max, `Pick up to ${TRAINING_DAYS.max} days, so you keep at least one full rest day.`)
      .refine((d) => new Set(d).size === d.length, 'Each day can only be picked once.')
      .transform((d) => [...d].sort((a, b) => a - b)),
    equipment: z.array(z.enum(EQUIPMENT)).min(1, 'Pick at least one kind of equipment, even if it is just bodyweight.'),
    /** One training day can be a functional fitness session (carries, kettlebells, circuits). */
    functional_day: z.int().min(0).max(6).nullable().default(null),
    runs: runScheduleSchema.default([]),
  })
  .refine((i) => i.functional_day === null || i.training_days.includes(i.functional_day), {
    message: 'Make the functional day one of your training days.',
    path: ['functional_day'],
  })
  .refine((i) => i.functional_day === null || i.training_days.length >= 3, {
    message: 'A functional day needs at least 3 training days, so 2 stay for lifting.',
    path: ['functional_day'],
  })

export type TrainerInput = z.output<typeof trainerInputSchema>
