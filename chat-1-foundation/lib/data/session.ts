import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { UserProfile } from '@/lib/types'

/** Authenticated user for this request (deduped across layout + page). */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
})

/** The user's profile row, or null if none exists yet. Deduped per request. */
export const getCurrentProfile = cache(async (userId: string): Promise<UserProfile | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('user_profiles')
    .select(
      'user_id, full_name, unit_preference, dob, biological_sex, height_cm, weight_kg, activity_level, primary_goal, available_equipment'
    )
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    console.error('[profile] load failed:', error.message)
    return null
  }
  return data as UserProfile | null
})
