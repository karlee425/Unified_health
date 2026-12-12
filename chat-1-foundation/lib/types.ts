import type {
  ActivityLevel,
  BiologicalSex,
  Equipment,
  PrimaryGoal,
  UnitPreference,
} from '@/lib/onboarding/options'

/** Row shape of public.user_profiles (see supabase/migrations/20261211000000_baseline_live_schema.sql). */
export interface UserProfile {
  user_id: string
  full_name: string | null
  unit_preference: UnitPreference
  dob: string | null
  biological_sex: BiologicalSex | null
  height_cm: number | null
  weight_kg: number | null
  activity_level: ActivityLevel | null
  primary_goal: PrimaryGoal | null
  available_equipment: Equipment[]
}
