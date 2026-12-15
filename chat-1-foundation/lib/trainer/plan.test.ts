import { describe, expect, it } from 'vitest'
import { targetExercisesSchema } from '@/lib/fitness/program'
import type { Exercise } from '@/lib/fitness/types'
import type { Equipment } from '@/lib/onboarding/options'
import { trainerInputSchema, type TrainerInput } from './options'
import { seedLibrary } from './test-fixtures/library'
import {
  SUPERSET_TRANSITION_SEC,
  applyEmphasis,
  availableExercises,
  buildTrainingPlan,
  canSuperset,
  chooseSplit,
  estimateMinutes,
  scheduleCost,
  prescribe,
  volumeStatus,
  volumeTarget,
  weeklyVolume,
} from './plan'

const LIBRARY = seedLibrary()
const byId = new Map(LIBRARY.map((e) => [e.id, e]))

const FULL_GYM: Equipment[] = ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'kettlebell']

function input(overrides: Partial<TrainerInput> = {}): TrainerInput {
  return {
    goal: 'hypertrophy',
    experience: 'intermediate',
    emphasis: 'balanced',
    session_minutes: 60,
    training_days: [0, 2, 4],
    equipment: FULL_GYM,
    functional_day: null,
    runs: [],
    ...overrides,
  }
}

describe('seed library fixture', () => {
  it('reads every seeded exercise', () => {
    expect(LIBRARY.length).toBe(168)
  })
})

describe('chooseSplit', () => {
  it('uses full body for 2 and 3 days, upper/lower for 4 and 5, push/pull/legs for 6', () => {
    expect(chooseSplit(2, 'balanced').split).toBe('full_body')
    expect(chooseSplit(3, 'balanced').templates).toHaveLength(3)
    expect(chooseSplit(4, 'balanced').split).toBe('upper_lower')
    expect(chooseSplit(5, 'balanced').templates).toHaveLength(5)
    expect(chooseSplit(6, 'balanced').split).toBe('push_pull_legs')
  })

  it('makes the fifth day match the emphasis', () => {
    expect(chooseSplit(5, 'glutes').templates[4]).toBe('glutes')
    expect(chooseSplit(5, 'lower').templates[4]).toBe('glutes')
    expect(chooseSplit(5, 'upper').templates[4]).toBe('arms')
  })
})

describe('applyEmphasis', () => {
  it('adds hip abduction and extra sets to lower days for a glute focus', () => {
    const day = applyEmphasis(
      { name: 'Lower A', kind: 'lower', slots: [{ patterns: ['squat'], role: 'compound' }] },
      'glutes'
    )
    expect(day.slots.map((s) => s.patterns[0])).toEqual(['squat', 'hip_thrust', 'hip_abduction'])
    expect(day.slots.find((s) => s.patterns[0] === 'hip_thrust')?.emphasised).toBe(true)
  })

  it('leaves upper days alone for a glute focus', () => {
    const slots = [{ patterns: ['horizontal_push' as const], role: 'compound' as const }]
    expect(applyEmphasis({ name: 'Upper A', kind: 'upper', slots }, 'glutes').slots).toEqual(slots)
  })
})

describe('prescribe', () => {
  it('uses heavy compound sets with long rests for strength', () => {
    expect(prescribe('strength', 'compound', 'intermediate')).toMatchObject({ rep_min: 4, rep_max: 6, rest_sec: 180 })
  })

  it('keeps beginners a rep further from failure, capped at 3', () => {
    expect(prescribe('hypertrophy', 'accessory', 'beginner').rir).toBe(2)
    expect(prescribe('hypertrophy', 'compound', 'beginner').rir).toBe(3)
  })
})

describe('buildTrainingPlan', () => {
  const combos: TrainerInput[] = []
  for (const days of [[0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]])
    for (const goal of ['hypertrophy', 'strength', 'fat_loss', 'endurance', 'maintenance'] as const)
      for (const emphasis of ['balanced', 'glutes', 'lower', 'upper'] as const)
        for (const session_minutes of [30, 60, 90] as const)
          combos.push(input({ training_days: days, goal, emphasis, session_minutes }))

  it('always produces valid program days that the Program Builder accepts', () => {
    for (const c of combos) {
      const plan = buildTrainingPlan(c, LIBRARY)
      expect(plan.days.map((d) => d.day_index)).toEqual(c.training_days)
      for (const day of plan.days) {
        expect(targetExercisesSchema.safeParse(day.targets).success).toBe(true)
        expect(day.targets.length).toBeGreaterThanOrEqual(3)
      }
      expect(plan.unfilled).toEqual([])
    }
  })

  it('fits each day into the session length when it can', () => {
    for (const c of combos) {
      for (const day of buildTrainingPlan(c, LIBRARY).days) {
        // Three exercises at two sets is the floor; past that the day must fit.
        const atFloor = day.targets.length === 3 && day.targets.every((t) => t.target_sets === 2)
        if (!atFloor) expect(day.estimated_minutes).toBeLessThanOrEqual(c.session_minutes)
      }
    }
  })

  it('is deterministic', () => {
    expect(buildTrainingPlan(input(), LIBRARY)).toEqual(buildTrainingPlan(input(), LIBRARY))
  })

  it('only uses equipment the person has', () => {
    const plan = buildTrainingPlan(input({ equipment: ['dumbbell'] }), LIBRARY)
    for (const t of plan.days.flatMap((d) => d.targets)) {
      expect(['dumbbell', 'bodyweight']).toContain(byId.get(t.exercise_id)!.equipment_required)
    }
  })

  it('still builds a full plan with bodyweight only', () => {
    const plan = buildTrainingPlan(input({ equipment: ['bodyweight'] }), LIBRARY)
    expect(plan.days.every((d) => d.targets.length >= 3)).toBe(true)
  })

  it('prefers machines and dumbbells over barbells for a new lifter', () => {
    const plan = buildTrainingPlan(input({ experience: 'beginner' }), LIBRARY)
    const first = byId.get(plan.days[0].targets[0].exercise_id)!
    expect(first.movement_pattern).toBe('squat')
    expect(first.equipment_required).toBe('machine')
  })

  it('varies the exercise for the same pattern across the week', () => {
    const plan = buildTrainingPlan(input({ training_days: [0, 1, 3, 4] }), LIBRARY)
    const pushes = [plan.days[0], plan.days[2]].map(
      (d) => d.targets.find((t) => byId.get(t.exercise_id)!.movement_pattern === 'horizontal_push')!.exercise_id
    )
    expect(new Set(pushes).size).toBe(2)
  })

  it('trains every major muscle group at least twice a week on 3 or more days', () => {
    for (const days of [[0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4, 5]]) {
      const plan = buildTrainingPlan(input({ training_days: days, session_minutes: 90 }), LIBRARY)
      for (const muscles of [['quads'], ['hamstrings'], ['glutes'], ['chest'], ['lats', 'upper_back']]) {
        // A day counts if the muscle is a primary or secondary mover in any exercise.
        const works = (e: Exercise) =>
          muscles.includes(e.primary_muscle_group) || e.secondary_muscle_groups.some((m) => muscles.includes(m))
        const hits = plan.days.filter((d) => d.targets.some((t) => works(byId.get(t.exercise_id)!))).length
        expect(hits, `${muscles.join('/')} on ${days.length} days`).toBeGreaterThanOrEqual(2)
      }
    }
  })

  it('gives more glute volume with a glute focus', () => {
    const balanced = buildTrainingPlan(input({ training_days: [0, 1, 3, 4] }), LIBRARY)
    const glutes = buildTrainingPlan(input({ training_days: [0, 1, 3, 4], emphasis: 'glutes' }), LIBRARY)
    expect(weeklyVolume(glutes.days, LIBRARY).glutes).toBeGreaterThan(weeklyVolume(balanced.days, LIBRARY).glutes)
  })

  it('lands an intermediate 4-day hypertrophy plan near the evidence-based weekly volume', () => {
    const plan = buildTrainingPlan(input({ training_days: [0, 1, 3, 4], session_minutes: 75 }), LIBRARY)
    const volume = weeklyVolume(plan.days, LIBRARY)
    const { min, max } = volumeTarget('hypertrophy', 'intermediate')
    for (const key of ['quads', 'glutes', 'chest', 'back']) {
      expect(volume[key], key).toBeGreaterThanOrEqual(min)
      expect(volume[key], key).toBeLessThanOrEqual(max + 4)
    }
  })
})

describe('estimateMinutes', () => {
  it('counts warm-up, ramp-up sets, setup, work and rest', () => {
    // 5 warm-up + 2 ramp-up + 1 setup + 3 × (45 + 120) s = 5 + 2 + 1 + 8.25 ≈ 16
    expect(estimateMinutes([{ target_sets: 3, rest_sec: 120 }])).toBe(16)
    expect(estimateMinutes([])).toBe(0)
  })
})

describe('trainerInputSchema', () => {
  it('sorts days and rejects too few or too many', () => {
    const ok = trainerInputSchema.parse({ ...input(), training_days: [4, 0, 2] })
    expect(ok.training_days).toEqual([0, 2, 4])
    expect(trainerInputSchema.safeParse({ ...input(), training_days: [1] }).success).toBe(false)
    expect(trainerInputSchema.safeParse({ ...input(), training_days: [0, 1, 2, 3, 4, 5, 6] }).success).toBe(false)
    expect(trainerInputSchema.safeParse({ ...input(), session_minutes: 50 }).success).toBe(false)
  })
})

describe('availableExercises', () => {
  it('always includes bodyweight moves', () => {
    expect(availableExercises(LIBRARY, []).every((e) => e.equipment_required === 'bodyweight')).toBe(true)
    expect(availableExercises(LIBRARY, []).length).toBeGreaterThan(0)
  })
})

describe('volumeStatus', () => {
  const range = { min: 10, max: 18 }
  it('labels light, on target, focus and high', () => {
    expect(volumeStatus(8, range, false)).toBe('light')
    expect(volumeStatus(14, range, false)).toBe('on_target')
    expect(volumeStatus(23, range, true)).toBe('focus')
    expect(volumeStatus(23, range, false)).toBe('high')
    expect(volumeStatus(30, range, true)).toBe('high')
  })
})

/* ----------------------------------------------------------- trainer v2 */

const MY_RUNS = [
  { day_index: 0, kind: 'tempo' as const },
  { day_index: 2, kind: 'moderate' as const },
  { day_index: 5, kind: 'long' as const },
]
const LEG_DAYS = /^(Lower|Legs|Glutes)/

describe('supersets', () => {
  const combos: TrainerInput[] = []
  for (const days of [[0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4, 5]])
    for (const goal of ['hypertrophy', 'strength', 'fat_loss'] as const)
      for (const session_minutes of [30, 45, 60, 90] as const)
        for (const functional_day of [null, 2])
          combos.push(input({ training_days: days, goal, session_minutes, functional_day, runs: MY_RUNS }))

  it('pairs exactly two neighbouring exercises that work different muscles', () => {
    for (const c of combos) {
      for (const day of buildTrainingPlan(c, LIBRARY).days) {
        expect(targetExercisesSchema.safeParse(day.targets).success).toBe(true)
        const labels = day.targets.map((t) => t.superset).filter(Boolean)
        for (const label of new Set(labels)) {
          const idx = day.targets.flatMap((t, i) => (t.superset === label ? [i] : []))
          expect(idx).toHaveLength(2)
          expect(idx[1] - idx[0]).toBe(1)
          const [a, b] = idx.map((i) => byId.get(day.targets[i].exercise_id)!)
          expect(canSuperset(a, b), `${a.name} + ${b.name}`).toBe(true)
          expect(day.targets[idx[0]].rest_sec).toBe(SUPERSET_TRANSITION_SEC)
          expect(day.targets[idx[1]].rest_sec).toBeGreaterThanOrEqual(60)
        }
      }
    }
  })

  it('never puts the main lift of a lifting day in a superset', () => {
    for (const c of combos) {
      for (const day of buildTrainingPlan(c, LIBRARY).days) {
        if (day.name !== 'Functional fitness') expect(day.targets[0].superset ?? null).toBeNull()
      }
    }
  })

  it('fits more exercises into an hour than straight sets would', () => {
    const plan = buildTrainingPlan(input({ training_days: [0, 1, 3, 4] }), LIBRARY)
    const average = plan.days.reduce((n, d) => n + d.targets.length, 0) / plan.days.length
    expect(average).toBeGreaterThanOrEqual(6)
    expect(plan.days.every((d) => d.estimated_minutes <= 60)).toBe(true)
  })

  it('does not pair two exercises for the same muscle', () => {
    const lib = (slug: string) => LIBRARY.find((e) => e.slug === slug)!
    expect(canSuperset(lib('barbell-bench-press'), lib('barbell-bent-over-row'))).toBe(true)
    expect(canSuperset(lib('barbell-back-squat'), lib('leg-press'))).toBe(false)
  })
})

describe('functional fitness day', () => {
  const plan = buildTrainingPlan(input({ training_days: [0, 2, 4, 5], functional_day: 2 }), LIBRARY)
  const wednesday = plan.days.find((d) => d.day_index === 2)!

  it('puts a kettlebell-and-carry circuit on the chosen day', () => {
    expect(wednesday.name).toBe('Functional fitness')
    const names = wednesday.targets.map((t) => byId.get(t.exercise_id)!.name)
    expect(names.some((n) => /swing/i.test(n))).toBe(true)
    expect(names.some((n) => /carry/i.test(n))).toBe(true)
    expect(wednesday.targets.filter((t) => t.superset).length).toBeGreaterThanOrEqual(4)
  })

  it('keeps the other days as lifting days', () => {
    expect(plan.days.map((d) => d.day_index)).toEqual([0, 2, 4, 5])
    expect(plan.days.filter((d) => d.name === 'Functional fitness')).toHaveLength(1)
    expect(plan.split).toBe('full_body')
  })

  it('works with bodyweight only', () => {
    const bw = buildTrainingPlan(input({ equipment: ['bodyweight'], functional_day: 2 }), LIBRARY)
    expect(bw.days.find((d) => d.day_index === 2)!.targets.length).toBeGreaterThanOrEqual(3)
  })

  it('must be one of at least three training days', () => {
    expect(trainerInputSchema.safeParse({ ...input(), functional_day: 1 }).success).toBe(false)
    expect(trainerInputSchema.safeParse({ ...input(), training_days: [0, 2], functional_day: 2 }).success).toBe(false)
    expect(trainerInputSchema.safeParse({ ...input(), functional_day: 2 }).success).toBe(true)
  })
})

describe('runs in the plan', () => {
  it('keeps leg days off the day before tempo and long runs when it can', () => {
    for (const days of [[1, 3, 4, 6], [0, 1, 3, 4], [1, 2, 3, 4, 6]]) {
      const plan = buildTrainingPlan(input({ training_days: days, runs: MY_RUNS }), LIBRARY)
      for (const d of plan.days) {
        if (!LEG_DAYS.test(d.name)) continue
        expect([6, 4], `${d.name} on day ${d.day_index}`).not.toContain(d.day_index)
      }
    }
  })

  it('keeps the usual order when there are no runs', () => {
    const plan = buildTrainingPlan(input({ training_days: [0, 1, 3, 4] }), LIBRARY)
    expect(plan.days.map((d) => d.name)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B'])
  })

  it('scores a leg day before a long run as worse than after an upper day', () => {
    const bad = scheduleCost([{ day_index: 4, kind: 'lower' }], [{ day_index: 5, kind: 'long' }])
    const fine = scheduleCost([{ day_index: 4, kind: 'upper' }], [{ day_index: 5, kind: 'long' }])
    expect(bad).toBeGreaterThan(fine)
    expect(fine).toBe(0)
  })

  it('rejects two runs on one day', () => {
    const twice = [
      { day_index: 0, kind: 'easy' },
      { day_index: 0, kind: 'tempo' },
    ]
    expect(trainerInputSchema.safeParse({ ...input(), runs: twice }).success).toBe(false)
  })
})
