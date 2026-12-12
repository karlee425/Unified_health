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
