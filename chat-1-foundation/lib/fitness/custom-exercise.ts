import { z } from 'zod'
import { EQUIPMENT } from '@/lib/onboarding/options'
import { MOVEMENT_PATTERNS, MUSCLE_GROUPS } from './vocab'

export const customExerciseSchema = z
  .object({
    name: z.string().trim().min(1, 'Give the exercise a name.').max(80, 'Keep the name under 80 characters.'),
    primary_muscle_group: z.enum(MUSCLE_GROUPS),
    secondary_muscle_groups: z.array(z.enum(MUSCLE_GROUPS)).max(6),
    movement_pattern: z.enum(MOVEMENT_PATTERNS),
    equipment_required: z.enum(EQUIPMENT),
    biomechanical_notes: z
      .string()
      .trim()
      .max(1000)
      .transform((v) => (v === '' ? null : v)),
  })
  .transform((v) => ({
    ...v,
    secondary_muscle_groups: [...new Set(v.secondary_muscle_groups)].filter(
      (m) => m !== v.primary_muscle_group
    ),
  }))

/** "my-" prefix keeps custom slugs clear of the seeded library's. */
export function customSlug(name: string, suffix: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/, '')
  return ['my', base, suffix.toLowerCase().replace(/[^a-z0-9]/g, '')].filter(Boolean).join('-')
}

export const MOVEMENT_LABELS: Record<(typeof MOVEMENT_PATTERNS)[number], string> = {
  squat: 'Squat',
  hinge: 'Hinge',
  lunge: 'Lunge or split squat',
  hip_thrust: 'Hip thrust or bridge',
  hip_extension: 'Hip extension',
  knee_extension: 'Knee extension',
  knee_flexion: 'Leg curl',
  hip_abduction: 'Hip abduction',
  hip_adduction: 'Hip adduction',
  calf_raise: 'Calf raise',
  horizontal_push: 'Horizontal push',
  vertical_push: 'Overhead press',
  chest_fly: 'Chest fly',
  horizontal_pull: 'Row',
  vertical_pull: 'Pulldown or pull-up',
  pullover: 'Pullover',
  shrug: 'Shrug',
  lateral_raise: 'Lateral raise',
  rear_delt_fly: 'Rear delt fly',
  front_raise: 'Front raise',
  elbow_flexion: 'Curl',
  elbow_extension: 'Triceps extension',
  wrist: 'Wrist or grip',
  core_flexion: 'Crunch',
  core_anti_extension: 'Plank or rollout',
  core_rotation: 'Rotation',
  back_extension: 'Back extension',
  carry: 'Carry',
}
