import { describe, expect, it } from 'vitest'
import { goalStatus, type Goal } from './goals'

const goal: Goal = { label: 'Lift', startWeightLb: 100, startReps: 9, goalLowLb: 150, goalHighLb: 160, repMin: 8, repMax: 10, stepLb: 5 }

describe('goalStatus', () => {
  it('starts at zero from the starting numbers when nothing is logged', () => {
    const s = goalStatus(goal, [])
    expect(s).toMatchObject({ weight: 100, reps: 9, date: null, progress: 0, next: 'Add a rep' })
  })

  it('uses the best set of the most recent session and calls for more weight at the top of the range', () => {
    const s = goalStatus(goal, [
      { date: '2026-01-01', weightLb: 140, reps: 8, rir: 2 },
      { date: '2026-01-08', weightLb: 110, reps: 10, rir: 2 },
      { date: '2026-01-08', weightLb: 90, reps: 10, rir: 4 },
    ])
    expect(s.weight).toBe(110)
    expect(s.next).toBe('Add weight: try 115 lb')
    expect(s.progress).toBeGreaterThan(0)
  })
})
