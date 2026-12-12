import { describe, expect, it } from 'vitest'
import { preferHistory, swapCandidates } from './swap'
import type { Exercise } from './types'

let n = 0
const ex = (over: Partial<Exercise>): Exercise => ({
  id: `id-${++n}`,
  slug: `s-${n}`,
  name: `E${n}`,
  primary_muscle_group: 'glutes',
  secondary_muscle_groups: [],
  movement_pattern: 'hip_thrust',
  equipment_required: 'barbell',
  aliases: [],
  biomechanical_notes: null,
  is_custom: false,
  ...over,
})

const target = ex({ name: 'Barbell Hip Thrust', secondary_muscle_groups: ['hamstrings', 'adductors'] })
const machine = ex({
  name: 'Machine Hip Thrust',
  equipment_required: 'machine',
  secondary_muscle_groups: ['hamstrings'],
})
const dumbbell = ex({
  name: 'Dumbbell Hip Thrust',
  equipment_required: 'dumbbell',
  secondary_muscle_groups: ['hamstrings', 'adductors'],
})
const bridge = ex({ name: 'Glute Bridge', equipment_required: 'bodyweight' })
const rdl = ex({ name: 'RDL', movement_pattern: 'hinge', primary_muscle_group: 'hamstrings' })
const kickback = ex({
  name: 'Cable Kickback',
  movement_pattern: 'hip_extension',
  equipment_required: 'cable',
})
const library = [target, machine, dumbbell, bridge, rdl, kickback]

describe('swapCandidates', () => {
  it('keeps same muscle and pattern, filtered to my equipment, ranked by overlap', () => {
    const out = swapCandidates(target, library, ['barbell', 'dumbbell', 'bodyweight'])
    expect(out.map((c) => c.exercise.name)).toEqual(['Dumbbell Hip Thrust', 'Glute Bridge'])
  })

  it('treats an empty equipment list as having everything', () => {
    expect(swapCandidates(target, library, [])).toHaveLength(3)
  })

  it('falls back to the same muscle when no pattern match is usable', () => {
    const out = swapCandidates(target, library, ['cable'])
    expect(out.map((c) => [c.exercise.name, c.samePattern])).toEqual([['Cable Kickback', false]])
  })

  it('skips excluded exercises', () => {
    const out = swapCandidates(target, library, [], new Set([dumbbell.id]))
    expect(out.map((c) => c.exercise.name)).toEqual(['Machine Hip Thrust', 'Glute Bridge'])
  })
})

describe('preferHistory', () => {
  it('lifts exercises with history within the same overlap', () => {
    const out = swapCandidates(target, library, [])
    const ranked = preferHistory(out, (id) => id === bridge.id)
    expect(ranked.map((c) => c.exercise.name)).toEqual([
      'Dumbbell Hip Thrust',
      'Machine Hip Thrust',
      'Glute Bridge',
    ])
    const ranked2 = preferHistory(
      swapCandidates(
        target,
        [target, bridge, ex({ name: 'A Bridge', equipment_required: 'bodyweight' })],
        []
      ),
      (id) => id === bridge.id
    )
    expect(ranked2[0].exercise.name).toBe('Glute Bridge')
  })
})
