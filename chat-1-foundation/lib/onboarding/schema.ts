import { z } from 'zod'
import {
  ACTIVITY_LEVELS,
  BIOLOGICAL_SEXES,
  EQUIPMENT,
  PRIMARY_GOALS,
  UNIT_PREFERENCES,
} from './options'
import { HEIGHT_CM_RANGE, MAX_AGE, MIN_AGE, WEIGHT_KG_RANGE, ageFromDob } from './rules'

/** Server-side source of truth for what the onboarding wizard may submit. */
export const onboardingSchema = z.object({
  fullName: z.string().trim().min(1, 'What should we call you?').max(100, 'That name is a bit long.'),
  unitPreference: z.enum(UNIT_PREFERENCES),
  dob: z.string().refine((value) => {
    const age = ageFromDob(value)
    return age !== null && age >= MIN_AGE && age <= MAX_AGE
  }, `Please enter a valid date of birth (ages ${MIN_AGE}–${MAX_AGE}).`),
  biologicalSex: z.enum(BIOLOGICAL_SEXES),
  heightCm: z
    .number()
    .min(HEIGHT_CM_RANGE.min, 'That height looks a little low. Mind double-checking it?')
    .max(HEIGHT_CM_RANGE.max, 'That height looks a little high. Mind double-checking it?'),
  weightKg: z
    .number()
    .min(WEIGHT_KG_RANGE.min, 'That weight looks a little low. Mind double-checking it?')
    .max(WEIGHT_KG_RANGE.max, 'That weight looks a little high. Mind double-checking it?'),
  activityLevel: z.enum(ACTIVITY_LEVELS),
  primaryGoal: z.enum(PRIMARY_GOALS),
  availableEquipment: z.array(z.enum(EQUIPMENT)).min(1, 'Pick at least one option, bodyweight always counts.'),
})

export type OnboardingInput = z.infer<typeof onboardingSchema>
