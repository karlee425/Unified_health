import { describe, expect, it } from 'vitest'
import { suggestNext } from './progression'

const base = { repMin: 8, repMax: 12, targetSets: 3, step: 5 }

describe('suggestNext', () => {
  it('gives nothing without history', () => {
    expect(suggestNext({ ...base, lastWorkingSets: [] })).toEqual({ reason: 'none', sets: [] })
  })

  it('adds a load step at the bottom of the range when every set hit the top', () => {
    const out = suggestNext({
      ...base,
      lastWorkingSets: [
        { load: 135, reps: 12 },
        { load: 135, reps: 12 },
        { load: 135, reps: 13 },
      ],
    })
    expect(out.reason).toBe('add_load')
    expect(out.sets).toEqual([
      { load: 140, reps: 8 },
      { load: 140, reps: 8 },
      { load: 140, reps: 8 },
    ])
  })

  it('keeps the load and adds a rep per set inside the range, capped at the top', () => {
    const out = suggestNext({
      ...base,
      lastWorkingSets: [
        { load: 135, reps: 12 },
        { load: 135, reps: 10 },
        { load: 135, reps: 9 },
      ],
    })
    expect(out.reason).toBe('add_reps')
    expect(out.sets.map((s) => s.reps)).toEqual([12, 11, 10])
    expect(out.sets.every((s) => s.load === 135)).toBe(true)
  })

  it('steps down when most sets fell below the range', () => {
    const out = suggestNext({
      ...base,
      lastWorkingSets: [
        { load: 135, reps: 7 },
        { load: 135, reps: 6 },
        { load: 135, reps: 8 },
      ],
    })
    expect(out.reason).toBe('reduce_load')
    expect(out.sets[0]).toEqual({ load: 130, reps: 8 })
  })

  it('one short last set inside an otherwise good session still adds reps', () => {
    const out = suggestNext({
      ...base,
      lastWorkingSets: [
        { load: 135, reps: 10 },
        { load: 135, reps: 9 },
        { load: 135, reps: 7 },
      ],
    })
    expect(out.reason).toBe('add_reps')
    expect(out.sets.map((s) => s.reps)).toEqual([11, 10, 8])
  })

  it('uses the heaviest load and ignores lighter back-off sets', () => {
    const out = suggestNext({
      ...base,
      lastWorkingSets: [
        { load: 135, reps: 12 },
        { load: 135, reps: 12 },
        { load: 95, reps: 6 },
      ],
    })
    expect(out.reason).toBe('add_load')
    expect(out.sets[0].load).toBe(140)
  })

  it('fills extra planned sets from the last set performed', () => {
    const out = suggestNext({ ...base, targetSets: 4, lastWorkingSets: [{ load: 50, reps: 9 }] })
    expect(out.sets).toHaveLength(4)
    expect(out.sets.every((s) => s.reps === 10 && s.load === 50)).toBe(true)
  })

  it('suggests a harder variation for bodyweight moves at the top', () => {
    const out = suggestNext({
      ...base,
      lastWorkingSets: [
        { load: null, reps: 12 },
        { load: null, reps: 12 },
      ],
    })
    expect(out.reason).toBe('add_difficulty')
    expect(out.sets[0]).toEqual({ load: null, reps: 12 })
  })

  it('never suggests a negative load', () => {
    const out = suggestNext({ ...base, lastWorkingSets: [{ load: 2.5, reps: 4 }] })
    expect(out.sets[0].load).toBe(0)
  })
})
