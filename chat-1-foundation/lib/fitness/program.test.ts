import { describe, expect, it } from 'vitest'
import { parseTargets, targetExercisesSchema, weekdayIndex } from './program'

const id = '11111111-1111-4111-8111-111111111111'
const base = {
  exercise_id: id,
  order: 0,
  target_sets: 3,
  rep_min: 8,
  rep_max: 12,
  rir_target: 2,
  rest_sec: 120,
}

describe('targetExercisesSchema', () => {
  it('accepts a normal day', () => {
    expect(targetExercisesSchema.safeParse([base, { ...base, order: 1, rir_target: null }]).success).toBe(
      true,
    )
  })

  it('rejects an upside-down rep range', () => {
    expect(targetExercisesSchema.safeParse([{ ...base, rep_min: 12, rep_max: 8 }]).success).toBe(false)
  })

  it('allows half-step RIR only', () => {
    expect(targetExercisesSchema.safeParse([{ ...base, rir_target: 1.5 }]).success).toBe(true)
    expect(targetExercisesSchema.safeParse([{ ...base, rir_target: 1.3 }]).success).toBe(false)
  })

  it('rejects duplicate positions', () => {
    expect(targetExercisesSchema.safeParse([base, base]).success).toBe(false)
  })
})

describe('parseTargets', () => {
  it('drops bad rows, sorts and renumbers', () => {
    const stored = [{ ...base, order: 5 }, { nope: true }, { ...base, order: 2, rep_min: 5, rep_max: 5 }]
    const out = parseTargets(stored)
    expect(out.map((t) => [t.order, t.rep_min])).toEqual([
      [0, 5],
      [1, 8],
    ])
  })

  it('treats non-arrays as empty', () => {
    expect(parseTargets(null)).toEqual([])
    expect(parseTargets({})).toEqual([])
  })
})

describe('weekdayIndex', () => {
  it('starts the week on Monday', () => {
    expect(weekdayIndex(new Date(2026, 11, 14))).toBe(0) // Mon Dec 14 2026
    expect(weekdayIndex(new Date(2026, 11, 13))).toBe(6) // Sun Dec 13 2026
  })
})
