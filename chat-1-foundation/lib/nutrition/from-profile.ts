import type { PrimaryGoal } from '@/lib/onboarding/options'
import { ageFromDob } from '@/lib/onboarding/rules'
import type { UserProfile } from '@/lib/types'
import type { NutritionInput } from './targets'

export type ProfileNutrition = { ok: true; input: NutritionInput } | { ok: false; missing: string[] }

/** Builds the nutrition engine's input from a profile, or lists what is missing. */
export function nutritionInputFromProfile(
  profile: Pick<UserProfile, 'dob' | 'biological_sex' | 'height_cm' | 'weight_kg' | 'activity_level' | 'primary_goal'>,
  goal: PrimaryGoal | null = profile.primary_goal,
  now: Date = new Date()
): ProfileNutrition {
  const missing: string[] = []
  const age = profile.dob ? ageFromDob(profile.dob, now) : null
  if (age === null) missing.push('date of birth')
  if (!profile.biological_sex) missing.push('biological sex')
  if (!profile.height_cm) missing.push('height')
  if (!profile.weight_kg) missing.push('weight')
  if (!profile.activity_level) missing.push('activity level')
  if (!goal) missing.push('goal')
  if (missing.length > 0) return { ok: false, missing }

  return {
    ok: true,
    input: {
      sex: profile.biological_sex!,
      age: age!,
      height_cm: Number(profile.height_cm),
      weight_kg: Number(profile.weight_kg),
      activity_level: profile.activity_level!,
      goal: goal!,
    },
  }
}
