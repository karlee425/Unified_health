import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { parseTargets, type SplitType, type TargetExercise } from '@/lib/fitness/program'
import type { PrimaryGoal } from '@/lib/onboarding/options'

export interface ProgramSummary {
  id: string
  name: string
  goal: PrimaryGoal | null
  split_type: SplitType | null
  is_active: boolean
  /** 'trainer' when the personal trainer generated it. */
  source: 'manual' | 'trainer'
  created_at: string
  day_count: number
}

export interface ProgramDay {
  id: string
  day_index: number
  name: string
  targets: TargetExercise[]
}

export interface ProgramDetail extends Omit<ProgramSummary, 'day_count'> {
  days: ProgramDay[]
}

/** The signed-in user's programs, active first. RLS limits rows to the owner. */
export const getPrograms = cache(async (): Promise<ProgramSummary[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('workout_programs')
    .select('id, name, goal, split_type, is_active, source, created_at, program_workouts(count)')
    .order('is_active', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[programs] list failed:', error.message)
    return []
  }
  return (data ?? []).map(({ program_workouts, ...p }) => ({
    ...(p as Omit<ProgramSummary, 'day_count'>),
    day_count: (program_workouts as unknown as Array<{ count: number }>)[0]?.count ?? 0,
  }))
})

/** One program with its days in weekday order, or null if it isn't the user's. */
export const getProgram = cache(async (id: string): Promise<ProgramDetail | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('workout_programs')
    .select(
      'id, name, goal, split_type, is_active, source, created_at, program_workouts(id, day_index, name, target_exercises)'
    )
    .eq('id', id)
    .maybeSingle()

  if (error) {
    console.error('[programs] load failed:', error.message)
    return null
  }
  if (!data) return null

  const { program_workouts, ...program } = data
  const days = (
    (program_workouts ?? []) as Array<{
      id: string
      day_index: number
      name: string
      target_exercises: unknown
    }>
  )
    .map((d) => ({
      id: d.id,
      day_index: d.day_index,
      name: d.name,
      targets: parseTargets(d.target_exercises),
    }))
    .sort((a, b) => a.day_index - b.day_index)

  return { ...(program as Omit<ProgramDetail, 'days'>), days }
})
