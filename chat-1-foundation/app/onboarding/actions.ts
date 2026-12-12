'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { onboardingSchema } from '@/lib/onboarding/schema'
import { createClient } from '@/lib/supabase/server'
import { round1 } from '@/lib/units'

/** `undefined` means success (the action redirects); otherwise a calm, user-facing message. */
export type SaveOnboardingResult = { error: string } | undefined

export async function saveOnboarding(input: unknown): Promise<SaveOnboardingResult> {
  const parsed = onboardingSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'A few details need another look.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const v = parsed.data
  const { error } = await supabase.from('user_profiles').upsert(
    {
      user_id: user.id,
      full_name: v.fullName,
      unit_preference: v.unitPreference,
      dob: v.dob,
      biological_sex: v.biologicalSex,
      height_cm: round1(v.heightCm),
      weight_kg: round1(v.weightKg),
      activity_level: v.activityLevel,
      primary_goal: v.primaryGoal,
      available_equipment: Array.from(new Set(v.availableEquipment)),
    },
    { onConflict: 'user_id' }
  )

  if (error) {
    console.error('[onboarding] save failed:', error.message)
    return { error: "We couldn't save that just now. Your answers are still here, so please try again." }
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}
