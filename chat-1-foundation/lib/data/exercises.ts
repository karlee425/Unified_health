import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { Exercise } from '@/lib/fitness/types'

const EXERCISE_COLUMNS =
  'id, slug, name, primary_muscle_group, secondary_muscle_groups, movement_pattern, equipment_required, aliases, biomechanical_notes, is_custom'

/** Global library plus the user's own custom exercises (RLS decides which). */
export const getExercises = cache(async (): Promise<Exercise[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase.from('exercises').select(EXERCISE_COLUMNS).order('name')

  if (error) {
    console.error('[exercises] load failed:', error.message)
    return []
  }
  return (data ?? []) as Exercise[]
})

export const getExerciseBySlug = cache(async (slug: string): Promise<Exercise | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('exercises')
    .select(EXERCISE_COLUMNS)
    .eq('slug', slug)
    .maybeSingle()
  if (error) {
    console.error('[exercises] lookup failed:', error.message)
    return null
  }
  return (data as Exercise | null) ?? null
})

export interface ExerciseHistory {
  sessions: Array<{
    sessionId: string
    date: string
    sets: Array<{ weight_kg: number | null; reps: number }>
  }>
  best: { weight_kg: number | null; reps: number; date: string } | null
}

/** Recent working sets for one exercise, grouped by session, plus the best set among them. */
export async function getExerciseHistory(exerciseId: string, sessions = 6): Promise<ExerciseHistory> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('exercise_logs')
    .select('session_id, set_number, weight_kg, reps, logged_at')
    .eq('exercise_id', exerciseId)
    .eq('set_type', 'working')
    .order('logged_at', { ascending: false })
    .limit(300)

  if (error) {
    console.error('[exercises] history failed:', error.message)
    return { sessions: [], best: null }
  }

  const rows = (data ?? []).map((r) => ({
    ...r,
    weight_kg: r.weight_kg === null ? null : Number(r.weight_kg),
  }))

  const grouped = new Map<string, { date: string; sets: Array<(typeof rows)[number]> }>()
  for (const r of rows) {
    const g = grouped.get(r.session_id) ?? { date: r.logged_at as string, sets: [] }
    g.sets.push(r)
    grouped.set(r.session_id, g)
  }
  const list = [...grouped].slice(0, sessions).map(([sessionId, g]) => ({
    sessionId,
    date: g.date,
    sets: [...g.sets]
      .sort((a, b) => a.set_number - b.set_number)
      .map(({ weight_kg, reps }) => ({ weight_kg, reps })),
  }))

  // Heaviest load wins; more reps breaks a tie. Bodyweight sets compare on reps.
  let best: ExerciseHistory['best'] = null
  for (const r of rows) {
    const better =
      !best ||
      (r.weight_kg ?? -1) > (best.weight_kg ?? -1) ||
      ((r.weight_kg ?? -1) === (best.weight_kg ?? -1) && r.reps > best.reps)
    if (better) best = { weight_kg: r.weight_kg, reps: r.reps, date: r.logged_at as string }
  }

  return { sessions: list, best }
}
