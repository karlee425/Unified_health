import type { Equipment } from '@/lib/onboarding/options'
import type { MovementPattern, MuscleGroup } from './vocab'

/** Row shape of public.exercises (after the phase 2 schema tidy-up). */
export interface Exercise {
  id: string
  slug: string
  name: string
  primary_muscle_group: MuscleGroup
  secondary_muscle_groups: MuscleGroup[]
  movement_pattern: MovementPattern
  equipment_required: Equipment
  aliases: string[]
  biomechanical_notes: string | null
  is_custom: boolean
}
