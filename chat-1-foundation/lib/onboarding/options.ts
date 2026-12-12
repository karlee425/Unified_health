export const UNIT_PREFERENCES = ['imperial', 'metric'] as const
export const BIOLOGICAL_SEXES = ['female', 'male'] as const
export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'active', 'very_active'] as const
export const PRIMARY_GOALS = [
  'hypertrophy',
  'strength',
  'fat_loss',
  'endurance',
  'maintenance',
] as const
export const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'cable',
  'machine',
  'bodyweight',
  'kettlebell',
] as const

export type UnitPreference = (typeof UNIT_PREFERENCES)[number]
export type BiologicalSex = (typeof BIOLOGICAL_SEXES)[number]
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number]
export type PrimaryGoal = (typeof PRIMARY_GOALS)[number]
export type Equipment = (typeof EQUIPMENT)[number]

interface Option<T extends string> {
  value: T
  label: string
  description?: string
}

export const UNIT_OPTIONS: Option<UnitPreference>[] = [
  { value: 'imperial', label: 'Imperial (lb, ft)' },
  { value: 'metric', label: 'Metric (kg, cm)' },
]

export const SEX_OPTIONS: Option<BiologicalSex>[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
]

export const ACTIVITY_OPTIONS: Option<ActivityLevel>[] = [
  { value: 'sedentary', label: 'Mostly seated', description: 'Desk-based day, little planned exercise' },
  { value: 'light', label: 'Lightly active', description: 'Exercise or sport 1–3 days a week' },
  { value: 'moderate', label: 'Moderately active', description: 'Exercise or sport 3–5 days a week' },
  { value: 'active', label: 'Very active', description: 'Hard training 6–7 days a week' },
  { value: 'very_active', label: 'Extremely active', description: 'Physical job plus regular training' },
]

export const GOAL_OPTIONS: Option<PrimaryGoal>[] = [
  { value: 'hypertrophy', label: 'Build muscle', description: 'Gradual size and shape' },
  { value: 'strength', label: 'Get stronger', description: 'Heavier lifts, lower reps' },
  { value: 'fat_loss', label: 'Lose body fat', description: 'Steady, sustainable change' },
  { value: 'endurance', label: 'Build endurance', description: 'Stamina and cardio capacity' },
  { value: 'maintenance', label: 'Maintain', description: 'Stay consistent with what works' },
]

export const EQUIPMENT_OPTIONS: Option<Equipment>[] = [
  { value: 'barbell', label: 'Barbell' },
  { value: 'dumbbell', label: 'Dumbbells' },
  { value: 'cable', label: 'Cable machine' },
  { value: 'machine', label: 'Weight machines' },
  { value: 'bodyweight', label: 'Bodyweight' },
  { value: 'kettlebell', label: 'Kettlebell' },
]
