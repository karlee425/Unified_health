import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Exercise } from '@/lib/fitness/types'
import type { MovementPattern, MuscleGroup } from '@/lib/fitness/vocab'
import type { Equipment } from '@/lib/onboarding/options'

/** Test helper only. */
/** The real seeded library, read from the migration so the tests track it. */
export function seedLibrary(): Exercise[] {
  const sql = readFileSync(join(__dirname, '../../../supabase/migrations/20261212000100_seed_exercises.sql'), 'utf8')
  const row =
    /^\s*\('([^']+)', '((?:[^']|'')+)', '([a-z_]+)', (array\[[^\]]*\]|'\{\}'::text\[\]), '([a-z_]+)', '([a-z_]+)'/gm
  const list: Exercise[] = []
  for (const m of sql.matchAll(row)) {
    const secondary = m[4].startsWith('array') ? [...m[4].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]) : []
    list.push({
      id: `00000000-0000-4000-8000-${String(list.length).padStart(12, '0')}`,
      slug: m[1],
      name: m[2].replace(/''/g, "'"),
      primary_muscle_group: m[3] as MuscleGroup,
      secondary_muscle_groups: secondary as MuscleGroup[],
      movement_pattern: m[5] as MovementPattern,
      equipment_required: m[6] as Equipment,
      aliases: [],
      biomechanical_notes: null,
      is_custom: false,
    })
  }
  return list
}

