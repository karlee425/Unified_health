import { describe, expect, it } from 'vitest'
import { customExerciseSchema, customSlug } from './custom-exercise'

describe('customSlug', () => {
  it('makes a valid, prefixed slug', () => {
    expect(customSlug('Hip Thrust (band, paused)', 'a1B2c3')).toBe('my-hip-thrust-band-paused-a1b2c3')
    expect(customSlug('!!!', 'x9')).toBe('my-x9')
    expect(customSlug('Café curl', 'q')).toBe('my-cafe-curl-q')
  })
  it('matches the database slug format', () => {
    expect(customSlug('  Weird -- name  ', 'z1')).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })
})

describe('customExerciseSchema', () => {
  it('drops the primary muscle from the secondary list', () => {
    const out = customExerciseSchema.parse({
      name: 'Band hip thrust',
      primary_muscle_group: 'glutes',
      secondary_muscle_groups: ['glutes', 'hamstrings', 'hamstrings'],
      movement_pattern: 'hip_thrust',
      equipment_required: 'bodyweight',
      biomechanical_notes: '',
    })
    expect(out.secondary_muscle_groups).toEqual(['hamstrings'])
    expect(out.biomechanical_notes).toBeNull()
  })
})
