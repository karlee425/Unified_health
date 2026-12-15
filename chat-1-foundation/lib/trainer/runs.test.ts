import { describe, expect, it } from 'vitest'
import { nextLongRun, runPrescription, runWeekNote } from './runs'

describe('runPrescription', () => {
  it('describes each kind of run with an effort', () => {
    for (const kind of ['easy', 'moderate', 'tempo', 'long'] as const) {
      const rx = runPrescription(kind)
      expect(rx.minutes).toBeGreaterThan(0)
      expect(rx.effort).toMatch(/Effort/)
    }
    expect(runPrescription('tempo').summary).toMatch(/comfortably hard/)
  })
})

describe('nextLongRun', () => {
  const run = (performed_on: string, km: number) => ({ performed_on, kind: 'long', distance_km: km, duration_sec: 3600 })

  it('adds about 10% to a recent long run', () => {
    expect(nextLongRun([run('2026-12-12', 16.09)], '2026-12-15', 'imperial')).toMatch(/Last long run 10\.0 mi\. Aim for about 11\.0 mi/)
    expect(nextLongRun([run('2026-12-12', 10)], '2026-12-15', 'metric')).toMatch(/Aim for about 11\.0 km/)
  })

  it('caps the jump at about a mile', () => {
    expect(nextLongRun([run('2026-12-12', 32.19)], '2026-12-15', 'imperial')).toMatch(/Aim for about 21\.0 mi/)
  })

  it('repeats the distance after a long break, and says nothing with no long runs', () => {
    expect(nextLongRun([run('2026-10-01', 16.09)], '2026-12-15', 'imperial')).toMatch(/Repeat that distance/)
    expect(nextLongRun([{ ...run('2026-12-12', 5), kind: 'easy' }], '2026-12-15', 'imperial')).toBeNull()
  })
})

describe('runWeekNote', () => {
  it('reminds a tempo + moderate + long week to keep the long run easy', () => {
    const note = runWeekNote([
      { day_index: 0, kind: 'tempo' },
      { day_index: 2, kind: 'moderate' },
      { day_index: 5, kind: 'long' },
    ])
    expect(note).toMatch(/3 runs, about 155 minutes/)
    expect(note).toMatch(/long run .* truly easy/)
    expect(runWeekNote([])).toBeNull()
  })
})
