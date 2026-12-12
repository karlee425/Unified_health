/**
 * Fixed fitness vocabularies. These lists must match the CHECK constraints in
 * supabase/migrations/20261212000000_phase2_schema_tidy.sql.
 */

export const MUSCLE_GROUPS = [
  'quads',
  'hamstrings',
  'glutes',
  'adductors',
  'abductors',
  'calves',
  'chest',
  'lats',
  'upper_back',
  'lower_back',
  'traps',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
] as const

export const MOVEMENT_PATTERNS = [
  'squat',
  'hinge',
  'lunge',
  'hip_thrust',
  'hip_extension',
  'knee_extension',
  'knee_flexion',
  'hip_abduction',
  'hip_adduction',
  'calf_raise',
  'horizontal_push',
  'vertical_push',
  'chest_fly',
  'horizontal_pull',
  'vertical_pull',
  'pullover',
  'shrug',
  'lateral_raise',
  'rear_delt_fly',
  'front_raise',
  'elbow_flexion',
  'elbow_extension',
  'wrist',
  'core_flexion',
  'core_anti_extension',
  'core_rotation',
  'back_extension',
  'carry',
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]
export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number]

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  adductors: 'Adductors',
  abductors: 'Abductors',
  calves: 'Calves',
  chest: 'Chest',
  lats: 'Lats',
  upper_back: 'Upper back',
  lower_back: 'Lower back',
  traps: 'Traps',
  front_delts: 'Front delts',
  side_delts: 'Side delts',
  rear_delts: 'Rear delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
}

/** Coarser groups for the library filter chips. */
export const MUSCLE_FILTERS: ReadonlyArray<{ label: string; muscles: readonly MuscleGroup[] }> = [
  { label: 'Glutes', muscles: ['glutes', 'abductors'] },
  { label: 'Quads', muscles: ['quads'] },
  { label: 'Hamstrings', muscles: ['hamstrings'] },
  { label: 'Inner thigh', muscles: ['adductors'] },
  { label: 'Calves', muscles: ['calves'] },
  { label: 'Back', muscles: ['lats', 'upper_back', 'lower_back', 'traps'] },
  { label: 'Biceps', muscles: ['biceps', 'forearms'] },
  { label: 'Chest', muscles: ['chest'] },
  { label: 'Shoulders', muscles: ['front_delts', 'side_delts', 'rear_delts'] },
  { label: 'Triceps', muscles: ['triceps'] },
  { label: 'Core', muscles: ['abs', 'obliques'] },
]
