'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getExercises } from '@/lib/data/exercises'
import { getCurrentProfile } from '@/lib/data/session'
import { nutritionInputFromProfile } from '@/lib/nutrition/from-profile'
import { calculateTargets } from '@/lib/nutrition/targets'
import { GOAL_OPTIONS } from '@/lib/onboarding/options'
import { createClient } from '@/lib/supabase/server'
import { trainerInputSchema } from '@/lib/trainer/options'
import { buildTrainingPlan } from '@/lib/trainer/plan'

/** `undefined` means it worked (the action redirects); otherwise a calm message for the form. */
export type TrainerActionResult = { error: string } | undefined

const SAVE_FAILED = "Your plan didn't save just now. Your answers are still here, so try again in a moment."

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

function refreshAll() {
  revalidatePath('/fitness')
  revalidatePath('/fitness/trainer')
  revalidatePath('/fitness/programs')
  revalidatePath('/nutrition', 'layout')
  revalidatePath('/dashboard')
}

/** Builds a training plan and nutrition targets from the questionnaire, and makes the plan current. */
export async function generatePlan(input: unknown): Promise<TrainerActionResult> {
  const parsed = trainerInputSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'A few answers need another look.' }
  const answers = parsed.data

  const { supabase, user } = await requireUser()
  const [profile, library] = await Promise.all([getCurrentProfile(user.id), getExercises()])
  if (library.length === 0) return { error: SAVE_FAILED }

  const goalLabel = GOAL_OPTIONS.find((g) => g.value === answers.goal)?.label ?? 'Trainer plan'
  const runNote = answers.runs.length ? ` + ${answers.runs.length} ${answers.runs.length === 1 ? 'run' : 'runs'}` : ''
  const plan = buildTrainingPlan(answers, library, `${goalLabel} · ${answers.training_days.length} days${runNote}`)
  if (plan.days.some((d) => d.targets.length === 0)) {
    return { error: 'There are not enough exercises for your equipment to fill every day. Try adding bodyweight.' }
  }

  // The answers also update the profile, so the rest of the app agrees.
  const { error: profileError } = await supabase
    .from('user_profiles')
    .update({ primary_goal: answers.goal, available_equipment: Array.from(new Set(answers.equipment)) })
    .eq('user_id', user.id)
  if (profileError) console.error('[trainer] profile update failed:', profileError.message)

  const { error: prefsError } = await supabase.from('trainer_preferences').upsert(
    {
      user_id: user.id,
      experience: answers.experience,
      emphasis: answers.emphasis,
      session_minutes: answers.session_minutes,
      training_days: answers.training_days,
      functional_day: answers.functional_day,
      runs: answers.runs,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  )
  if (prefsError) {
    console.error('[trainer] preferences save failed:', prefsError.message)
    return { error: SAVE_FAILED }
  }

  const { error: programError } = await supabase.rpc('create_trainer_program', {
    p_name: plan.name,
    p_goal: plan.goal,
    p_split: plan.split,
    p_days: plan.days.map((d) => ({ day_index: d.day_index, name: d.name, target_exercises: d.targets })),
  })
  if (programError) {
    console.error('[trainer] program save failed:', programError.message)
    return { error: SAVE_FAILED }
  }

  // Nutrition targets need full biometrics; without them the plan still stands.
  if (profile) {
    const nutrition = nutritionInputFromProfile(profile, answers.goal)
    if (nutrition.ok) {
      const t = calculateTargets(nutrition.input)
      const { error } = await supabase.from('nutrition_targets').insert({
        user_id: user.id,
        calories: t.calories,
        protein_g: t.protein_g,
        carbs_g: t.carbs_g,
        fats_g: t.fats_g,
        fiber_g: t.fiber_g,
        goal: answers.goal,
        bmr_kcal: t.bmr_kcal,
        maintenance_kcal: t.maintenance_kcal,
        calculation_method: 'mifflin_st_jeor',
      })
      if (error) console.error('[trainer] nutrition targets save failed:', error.message)
    }
  }

  refreshAll()
  redirect('/fitness/trainer?built=1')
}
