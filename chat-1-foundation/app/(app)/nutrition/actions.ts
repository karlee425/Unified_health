'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/data/session'
import { nutritionInputFromProfile } from '@/lib/nutrition/from-profile'
import { calculateTargets } from '@/lib/nutrition/targets'
import { createClient } from '@/lib/supabase/server'

export type NutritionActionResult = { error: string } | undefined

/** Recalculates targets from the current profile (e.g. after a weight change). */
export async function recalculateTargets(): Promise<NutritionActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await getCurrentProfile(user.id)
  if (!profile) return { error: "We couldn't load your profile just now. Try again in a moment." }

  const nutrition = nutritionInputFromProfile(profile)
  if (!nutrition.ok) return { error: `Add your ${nutrition.missing.join(', ')} first.` }

  const t = calculateTargets(nutrition.input)
  const { error } = await supabase.from('nutrition_targets').insert({
    user_id: user.id,
    calories: t.calories,
    protein_g: t.protein_g,
    carbs_g: t.carbs_g,
    fats_g: t.fats_g,
    fiber_g: t.fiber_g,
    goal: nutrition.input.goal,
    bmr_kcal: t.bmr_kcal,
    maintenance_kcal: t.maintenance_kcal,
    calculation_method: 'mifflin_st_jeor',
  })
  if (error) {
    console.error('[nutrition] recalculate failed:', error.message)
    return { error: "Your targets didn't save just now. Try again in a moment." }
  }

  revalidatePath('/nutrition', 'layout')
  revalidatePath('/fitness/trainer')
}
