import { describe, expect, it } from 'vitest'
import { seedLibrary } from '@/lib/trainer/test-fixtures/library'
import { buildSummary, type SummaryInput } from './summary'

const LIBRARY = seedLibrary()
const squat = LIBRARY.find((e) => e.slug === 'barbell-back-squat')!
const pushup = LIBRARY.find((e) => e.slug === 'push-up')!

const input = (over: Partial<SummaryInput> = {}): SummaryInput => ({
  today: '2026-12-15',
  timeZone: 'America/Chicago',
  days: 7,
  unit: 'imperial',
  profile: { goal: 'hypertrophy', experience: 'intermediate', sessionMinutes: 60, equipment: ['barbell'], weightKg: 68 },
  targets: { calories: 2290, protein_g: 125, carbs_g: 270, fats_g: 75 },
  plan: {
    name: 'Build muscle',
    days: [
      {
        day_index: 1,
        name: 'Lower A',
        targets: [{ exercise_id: squat.id, order: 0, target_sets: 4, rep_min: 6, rep_max: 10, rir_target: 2, rest_sec: 150, superset: null }],
      },
    ],
  },
  runsPlanned: [{ day_index: 0, kind: 'tempo' }],
  sessions: [
    {
      started_at: '2026-12-15T01:30:00Z', // Monday evening in Chicago
      workout_name: 'Lower A',
      completed_at: '2026-12-15T02:30:00Z',
      session_rpe: 7,
      notes: 'Felt strong',
      sets: [
        { exercise_id: squat.id, set_type: 'warmup', weight_kg: 40, reps: 8, rir: null },
        { exercise_id: squat.id, set_type: 'working', weight_kg: 83.9, reps: 8, rir: 2 },
        { exercise_id: pushup.id, set_type: 'working', weight_kg: null, reps: 15, rir: 1 },
      ],
    },
    { started_at: '2026-11-01T15:00:00Z', workout_name: 'Old', completed_at: null, session_rpe: null, notes: null, sets: [] },
  ],
  runs: [{ performed_on: '2026-12-14', kind: 'tempo', distance_km: 8.05, duration_sec: 2400, avg_hr: 160, rpe: 7, notes: null }],
  food: [
    { date: '2026-12-14', calories: 2100, protein_g: 120, carbs_g: 230, fats_g: 70 },
    { date: '2026-12-15', calories: 0, protein_g: 0, carbs_g: 0, fats_g: 0 },
  ],
  library: LIBRARY,
  ...over,
})

describe('buildSummary', () => {
  const text = buildSummary(input())

  it('covers the plan with exercise ids, and the runs', () => {
    expect(text).toMatch(/0 Monday: Tempo run/)
    expect(text).toMatch(/1 Tuesday: Lower A \(~\d+ min\)/)
    expect(text).toMatch(/Barbell Back Squat `barbell-back-squat`: 4 × 6–10, RIR 2, rest 150s/)
    expect(text).toMatch(/Daily targets: 2290 kcal · 125 g protein/)
    expect(text).toMatch(/body weight: 150 lb/)
  })

  it('lists working sets in the person’s units, dated in their time zone', () => {
    expect(text).toMatch(/Mon, Dec 14: Lower A · session effort 7\/10/)
    expect(text).toMatch(/Barbell Back Squat: 185 lb × 8 @2/)
    expect(text).not.toMatch(/× 8 @null|90 lb × 8/)
    expect(text).toMatch(/Push-Up: BW × 15 @1/)
    expect(text).toMatch(/Notes: Felt strong/)
    expect(text).not.toMatch(/Old/)
  })

  it('summarises runs and food', () => {
    expect(text).toMatch(/## Runs \(1, 5 mi total\)/)
    expect(text).toMatch(/Tempo · 5 mi in 40:00 \(8:00 \/mi\) · 160 bpm, effort 7\/10/)
    expect(text).toMatch(/## Food \(1 of 2 days logged\)/)
    expect(text).toMatch(/Average on logged days: 2100 kcal · 120 g protein/)
  })

  it('handles an empty account', () => {
    const empty = buildSummary(input({ plan: null, runsPlanned: [], sessions: [], runs: [], food: [], targets: null }))
    expect(empty).toMatch(/No program yet/)
    expect(empty).toMatch(/None logged/)
    expect(empty).toMatch(/Nothing logged/)
  })

  it('never includes account details', () => {
    expect(text).not.toMatch(/user_id|email|karlee/i)
  })
})
