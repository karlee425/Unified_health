import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { parsePlan, type PlanEntry, type SetType } from '@/lib/fitness/session'

export interface LoggedSet {
  id: string
  exercise_id: string
  set_number: number
  set_type: SetType
  weight_kg: number | null
  reps: number
  rir: number | null
  original_exercise_id: string | null
}

export interface SessionDetail {
  id: string
  workout_name: string
  program_workout_id: string | null
  started_at: string
  completed_at: string | null
  session_rpe: number | null
  notes: string | null
  plan: PlanEntry[]
  sets: LoggedSet[]
}

export interface LastTime {
  date: string
  sets: Array<{ weight_kg: number | null; reps: number; rir: number | null }>
}

export interface SessionSummary {
  id: string
  workout_name: string
  started_at: string
  completed_at: string | null
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))

/** The user's unfinished session, if any (at most one, by index). */
export const getOpenSession = cache(async (): Promise<SessionSummary | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('id, workout_name, started_at, completed_at')
    .is('completed_at', null)
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) console.error('[workouts] open session lookup failed:', error.message)
  return data ?? null
})

export const getRecentSessions = cache(async (limit = 5): Promise<SessionSummary[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('id, workout_name, started_at, completed_at')
    .not('completed_at', 'is', null)
    .order('started_at', { ascending: false })
    .limit(limit)
  if (error) console.error('[workouts] recent sessions failed:', error.message)
  return data ?? []
})

export const getSession = cache(async (id: string): Promise<SessionDetail | null> => {
  const supabase = await createClient()
  const [session, logs] = await Promise.all([
    supabase
      .from('workout_sessions')
      .select(
        'id, workout_name, program_workout_id, started_at, completed_at, session_rpe, notes, planned_exercises',
      )
      .eq('id', id)
      .maybeSingle(),
    supabase
      .from('exercise_logs')
      .select('id, exercise_id, set_number, set_type, weight_kg, reps, rir, original_exercise_id')
      .eq('session_id', id)
      .order('set_number'),
  ])

  if (session.error) console.error('[workouts] session load failed:', session.error.message)
  if (logs.error) console.error('[workouts] set load failed:', logs.error.message)
  if (!session.data) return null

  const { planned_exercises, session_rpe, ...rest } = session.data
  return {
    ...rest,
    session_rpe: num(session_rpe),
    plan: parsePlan(planned_exercises),
    sets: (logs.data ?? []).map((l) => ({
      ...l,
      set_type: l.set_type as SetType,
      weight_kg: num(l.weight_kg),
      rir: num(l.rir),
    })),
  }
})

/**
 * Working sets from the most recent other session for each exercise.
 * One small indexed query per exercise (idx_exercise_logs_user_history).
 */
export async function getLastTimes(
  exerciseIds: string[],
  excludeSessionId: string | null,
): Promise<Record<string, LastTime>> {
  if (exerciseIds.length === 0) return {}
  const supabase = await createClient()

  const results = await Promise.all(
    exerciseIds.map(async (exerciseId) => {
      let query = supabase
        .from('exercise_logs')
        .select('session_id, set_number, weight_kg, reps, rir, logged_at')
        .eq('exercise_id', exerciseId)
        .eq('set_type', 'working')
        .order('logged_at', { ascending: false })
        .limit(30)
      if (excludeSessionId) query = query.neq('session_id', excludeSessionId)

      const { data, error } = await query
      if (error) {
        console.error('[workouts] last time failed:', error.message)
        return null
      }
      if (!data || data.length === 0) return null

      const latest = data[0].session_id
      const sets = data
        .filter((r) => r.session_id === latest)
        .sort((a, b) => a.set_number - b.set_number)
        .map((r) => ({ weight_kg: num(r.weight_kg), reps: r.reps, rir: num(r.rir) }))
      return [exerciseId, { date: data[0].logged_at as string, sets }] as const
    }),
  )

  return Object.fromEntries(results.filter((r): r is NonNullable<typeof r> => r !== null))
}
