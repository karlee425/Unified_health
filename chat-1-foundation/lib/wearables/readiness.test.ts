import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, readinessAt, type Day } from './readiness'

const day = (over: Partial<Day> = {}): Day => ({
  date: '2026-01-01',
  recovery: 60,
  hrv: 60,
  restingHr: 50,
  asleepHours: 6,
  needHours: 8,
  strain: 10,
  strainFinal: true,
  ...over,
})

describe('readinessAt', () => {
  const history = Array.from({ length: 10 }, () => day())

  it('weights recovery, sleep and strain balance', () => {
    // 0.5 * 60 + 0.3 * 75 + 0.2 * 100
    expect(readinessAt([...history, day()], 10, DEFAULT_SETTINGS)?.score).toBe(73)
  })

  it('ignores an unfinished cycle when judging strain', () => {
    const days = [...history, day({ strain: 40, strainFinal: false }), day()]
    expect(readinessAt(days, 11, DEFAULT_SETTINGS)?.strainRatio).toBe(1)
  })

  it('returns null instead of guessing when data is missing', () => {
    expect(readinessAt([...history, day({ recovery: null })], 10, DEFAULT_SETTINGS)).toBeNull()
    expect(readinessAt([day(), day()], 1, DEFAULT_SETTINGS)).toBeNull()
  })
})
