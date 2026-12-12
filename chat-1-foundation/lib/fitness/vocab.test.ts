import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EQUIPMENT } from '@/lib/onboarding/options'
import { MOVEMENT_PATTERNS, MUSCLE_GROUPS } from './vocab'

const tidy = readFileSync(
  new URL('../../supabase/migrations/20261212000000_phase2_schema_tidy.sql', import.meta.url),
  'utf8',
)
const seed = readFileSync(
  new URL('../../supabase/migrations/20261212000100_seed_exercises.sql', import.meta.url),
  'utf8',
)

/** Quoted words inside the named CHECK constraint. */
function checkValues(name: string): string[] {
  const start = tidy.indexOf(name)
  const body = tidy.slice(start, tidy.indexOf('))', start))
  return [...body.matchAll(/'([a-z_]+)'/g)].map((m) => m[1])
}

describe('fitness vocabularies match the database', () => {
  it('muscle groups', () => {
    expect(checkValues('exercises_primary_muscle_group_check')).toEqual([...MUSCLE_GROUPS])
  })
  it('movement patterns', () => {
    expect(checkValues('exercises_movement_pattern_check')).toEqual([...MOVEMENT_PATTERNS])
  })
  it('equipment uses the onboarding words', () => {
    expect(checkValues('exercises_equipment_required_check')).toEqual([...EQUIPMENT])
  })
})

describe('exercise seed', () => {
  const rows = [
    ...seed.matchAll(
      /^\s+\('([a-z0-9-]+)', '((?:[^']|'')+)', '([a-z_]+)', (?:array\[[^\]]*\]|'\{\}'::text\[\]), '([a-z_]+)', '([a-z]+)'/gm,
    ),
  ]

  it('has about 150 hand-curated movements with unique slugs', () => {
    expect(rows.length).toBeGreaterThanOrEqual(140)
    expect(new Set(rows.map((r) => r[1])).size).toBe(rows.length)
  })

  it('uses only known vocabulary', () => {
    for (const [, , , muscle, pattern, equipment] of rows) {
      expect(MUSCLE_GROUPS).toContain(muscle)
      expect(MOVEMENT_PATTERNS).toContain(pattern)
      expect(EQUIPMENT).toContain(equipment)
    }
  })
})
