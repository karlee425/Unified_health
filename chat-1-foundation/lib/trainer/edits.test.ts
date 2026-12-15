import { describe, expect, it } from 'vitest'
import { applyChanges, type Change, type PlanState } from './edits'
import { buildTrainingPlan } from './plan'
import { seedLibrary } from './test-fixtures/library'

const LIBRARY = seedLibrary()
const bySlug = new Map(LIBRARY.map((e) => [e.slug, e]))
const slugOf = (id: string) => LIBRARY.find((e) => e.id === id)!.slug

const built = buildTrainingPlan(
  {
    goal: 'hypertrophy',
    experience: 'intermediate',
    emphasis: 'balanced',
    session_minutes: 60,
    training_days: [1, 3, 4, 6],
    equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'kettlebell'],
    functional_day: null,
    runs: [],
  },
  LIBRARY
)
const STATE: PlanState = {
  days: built.days.map((d, i) => ({ id: `day-${i}`, day_index: d.day_index, name: d.name, targets: d.targets })),
  runs: [{ day_index: 5, kind: 'long' }],
}
const tuesday = STATE.days[0]
const first = slugOf(tuesday.targets[0].exercise_id)
const second = slugOf(tuesday.targets[1].exercise_id)

const change = (c: Partial<Change> & Pick<Change, 'op' | 'day'>): Change => ({
  exercise: null,
  other: null,
  to_day: null,
  sets: null,
  rep_min: null,
  rep_max: null,
  rir: null,
  rest_sec: null,
  run_kind: null,
  ...c,
})

function ok(result: ReturnType<typeof applyChanges>) {
  if (!result.ok) throw new Error(result.error)
  return result
}

describe('applyChanges', () => {
  it('swaps an exercise and keeps its sets and reps', () => {
    const r = ok(applyChanges(STATE, [change({ op: 'swap_exercise', day: 1, exercise: first, other: 'dumbbell-bench-press' })], LIBRARY))
    const t = r.days[0].targets[0]
    expect(t.exercise_id).toBe(bySlug.get('dumbbell-bench-press')!.id)
    expect(t.target_sets).toBe(tuesday.targets[0].target_sets)
    expect(r.changedDayIds).toEqual(['day-0'])
    expect(r.lines[0]).toMatch(/swap .* for Dumbbell Bench Press/)
    expect(STATE.days[0].targets[0].exercise_id).toBe(tuesday.targets[0].exercise_id)
  })

  it('adds, changes and removes exercises', () => {
    const r = ok(
      applyChanges(
        STATE,
        [
          change({ op: 'add_exercise', day: 1, exercise: 'hammer-curl', sets: 3, rep_min: 10, rep_max: 15 }),
          change({ op: 'set_prescription', day: 1, exercise: first, sets: 5, rep_min: 4, rep_max: 6 }),
          change({ op: 'remove_exercise', day: 1, exercise: second }),
        ],
        LIBRARY
      )
    )
    const ids = r.days[0].targets.map((t) => slugOf(t.exercise_id))
    expect(ids).toContain('hammer-curl')
    expect(ids).not.toContain(second)
    expect(r.days[0].targets[0]).toMatchObject({ target_sets: 5, rep_min: 4, rep_max: 6 })
    expect(r.lines).toHaveLength(3)
    expect(r.times[0].day_index).toBe(1)
  })

  it('pairs and unpairs a superset', () => {
    const plain = { ...STATE, days: [{ ...tuesday, targets: tuesday.targets.map((t) => ({ ...t, superset: null })) }] }
    const last = slugOf(tuesday.targets.at(-1)!.exercise_id)
    const paired = ok(applyChanges(plain, [change({ op: 'pair_superset', day: 1, exercise: first, other: last })], LIBRARY))
    const t = paired.days[0].targets
    expect(slugOf(t[1].exercise_id)).toBe(last)
    expect(t[0].superset).toBe('A')
    expect(t[1].superset).toBe('A')
    expect(t[0].rest_sec).toBe(15)

    const undone = ok(applyChanges({ ...plain, days: paired.days }, [change({ op: 'unpair_superset', day: 1, exercise: first })], LIBRARY))
    expect(undone.days[0].targets.every((x) => !x.superset)).toBe(true)
    expect(undone.days[0].targets[0].rest_sec).toBeGreaterThanOrEqual(60)
  })

  it('moves a day only to an empty weekday', () => {
    const r = ok(applyChanges(STATE, [change({ op: 'move_day', day: 1, to_day: 2 })], LIBRARY))
    expect(r.days[0].day_index).toBe(2)
    const clash = applyChanges(STATE, [change({ op: 'move_day', day: 1, to_day: 3 })], LIBRARY)
    expect(clash.ok).toBe(false)
  })

  it('changes the run schedule', () => {
    const r = ok(
      applyChanges(
        STATE,
        [change({ op: 'set_run', day: 5, run_kind: 'none' }), change({ op: 'set_run', day: 6, run_kind: 'long' })],
        LIBRARY
      )
    )
    expect(r.runs).toEqual([{ day_index: 6, kind: 'long' }])
    expect(r.runsChanged).toBe(true)
    expect(r.changedDayIds).toEqual([])
    expect(applyChanges({ ...STATE, runs: null }, [change({ op: 'set_run', day: 0, run_kind: 'easy' })], LIBRARY).ok).toBe(false)
  })

  it('rejects changes that break the rules', () => {
    const bad: Change[][] = [
      [],
      [change({ op: 'swap_exercise', day: 0, exercise: first, other: 'leg-press' })],
      [change({ op: 'swap_exercise', day: 1, exercise: first, other: 'not-a-real-exercise' })],
      [change({ op: 'swap_exercise', day: 1, exercise: first, other: second })],
      [change({ op: 'remove_exercise', day: 1, exercise: 'leg-press' })],
      [change({ op: 'set_prescription', day: 1, exercise: first, sets: 40 })],
      [change({ op: 'set_prescription', day: 1, exercise: first, rep_min: 12, rep_max: 6 })],
      [change({ op: 'set_prescription', day: 1, exercise: first, rir: 0.3 })],
      [change({ op: 'add_exercise', day: 1, exercise: first })],
      [change({ op: 'set_run', day: 9, run_kind: 'easy' })],
    ]
    for (const changes of bad) {
      const r = applyChanges(STATE, changes, LIBRARY)
      expect(r.ok, JSON.stringify(changes)).toBe(false)
    }
  })
})
