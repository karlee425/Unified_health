import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { PrimaryGoal } from '@/lib/onboarding/options'
import { runScheduleSchema, type Emphasis, type ExperienceLevel, type PlannedRun, type SessionMinutes } from '@/lib/trainer/options'

export interface TrainerPreferences {
  experience: ExperienceLevel
  emphasis: Emphasis
  session_minutes: SessionMinutes
  training_days: number[]
  functional_day: number | null
  runs: PlannedRun[]
  updated_at: string
}

export interface StoredNutritionTargets {
  calories: number
  protein_g: number
  carbs_g: number
  fats_g: number
  fiber_g: number | null
  goal: PrimaryGoal | null
  bmr_kcal: number | null
  maintenance_kcal: number | null
  effective_date: string
}

/** The questionnaire answers from the last time the trainer built a plan. */
export const getTrainerPreferences = cache(async (): Promise<TrainerPreferences | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('trainer_preferences')
    .select('experience, emphasis, session_minutes, training_days, functional_day, runs, updated_at')
    .maybeSingle()
  if (error) {
    console.error('[trainer] preferences load failed:', error.message)
    return null
  }
  if (!data) return null
  const runs = runScheduleSchema.safeParse(data.runs)
  return { ...(data as Omit<TrainerPreferences, 'runs'>), runs: runs.success ? runs.data : [] }
})

/** The newest nutrition targets row, or null if none yet. */
export const getNutritionTargets = cache(async (): Promise<StoredNutritionTargets | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('nutrition_targets')
    .select('calories, protein_g, carbs_g, fats_g, fiber_g, goal, bmr_kcal, maintenance_kcal, effective_date')
    .order('effective_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) {
    console.error('[nutrition] targets load failed:', error.message)
    return null
  }
  return data as StoredNutritionTargets | null
})
