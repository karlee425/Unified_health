import { cache } from 'react'
import type { SummarySession } from '@/lib/coach/summary'
import { createClient } from '@/lib/supabase/server'

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))

/** Workouts started on or after `sinceIso` (a timestamp), with their logged sets. */
export const getSessionsSince = cache(async (sinceIso: string): Promise<SummarySession[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('workout_sessions')
    .select(
      'started_at, workout_name, completed_at, session_rpe, notes, exercise_logs(exercise_id, set_number, set_type, weight_kg, reps, rir)'
    )
    .gte('started_at', sinceIso)
    .order('started_at', { ascending: true })
    .limit(100)
  if (error) {
    console.error('[coach] sessions load failed:', error.message)
    return []
  }
  return (data ?? []).map(({ exercise_logs, ...s }) => ({
    ...s,
    session_rpe: num(s.session_rpe),
    sets: ((exercise_logs ?? []) as Array<Record<string, unknown>>)
      .sort((a, b) => Number(a.set_number) - Number(b.set_number))
      .map((x) => ({
        exercise_id: String(x.exercise_id),
        set_type: String(x.set_type ?? 'working'),
        weight_kg: num(x.weight_kg),
        reps: Number(x.reps),
        rir: num(x.rir),
      })),
  }))
})
