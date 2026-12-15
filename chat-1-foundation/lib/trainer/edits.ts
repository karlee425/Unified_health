import { z } from 'zod'
import {
  DEFAULT_TARGET,
  LIMITS,
  SUPERSET_LABELS,
  WEEKDAYS,
  normalizeSupersets,
  targetExercisesSchema,
  type TargetExercise,
} from '@/lib/fitness/program'
import { PLANNED_RUN_KINDS, RUN_KIND_LABELS } from '@/lib/fitness/runs'
import type { Exercise } from '@/lib/fitness/types'
import type { PlannedRun } from './options'
import { SUPERSET_TRANSITION_SEC, estimateMinutes } from './plan'

/**
 * Changes the trainer chat can propose. Claude only suggests them; this file
 * checks every one against the plan as it is now and the exercise library,
 * and nothing is saved until the person approves. Pure, so it can be tested.
 */

export const CHANGE_OPS = [
  'swap_exercise',
  'add_exercise',
  'remove_exercise',
  'set_prescription',
  'pair_superset',
  'unpair_superset',
  'move_day',
  'set_run',
] as const
export type ChangeOp = (typeof CHANGE_OPS)[number]

export const MAX_CHANGES = 12

/**
 * One change, kept flat (every field present, unused ones null) so it is easy
 * for the model to fill in. Numbers are checked properly in applyChanges.
 */
export const changeSchema = z.object({
  op: z.enum(CHANGE_OPS),
  /** Weekday the change is on, 0 = Monday. For move_day, the day it moves from. */
  day: z.number(),
  /** Exercise slug the change is about. */
  exercise: z.string().nullable(),
  /** swap_exercise: the new exercise. pair_superset: the partner. add_exercise: add after this one. */
  other: z.string().nullable(),
  /** move_day: the weekday it moves to. */
  to_day: z.number().nullable(),
  sets: z.number().nullable(),
  rep_min: z.number().nullable(),
  rep_max: z.number().nullable(),
  rir: z.number().nullable(),
  rest_sec: z.number().nullable(),
  /** set_run: the run for that day, or "none" to take it off. */
  run_kind: z.enum([...PLANNED_RUN_KINDS, 'none']).nullable(),
})
export type Change = z.infer<typeof changeSchema>

export const changesSchema = z.array(changeSchema).max(MAX_CHANGES)

export interface EditableDay {
  id: string
  day_index: number
  name: string
  targets: TargetExercise[]
}

export interface PlanState {
  days: EditableDay[]
  /** null when there are no trainer preferences to hold a run schedule. */
  runs: PlannedRun[] | null
}

export interface DayTime {
  day_index: number
  name: string
  before: number
  after: number
}

export type ApplyResult =
  | {
      ok: true
      days: EditableDay[]
      runs: PlannedRun[] | null
      /** Days whose row needs saving. */
      changedDayIds: string[]
      runsChanged: boolean
      /** One plain sentence per change, for the approval card. */
      lines: string[]
      times: DayTime[]
    }
  | { ok: false; error: string }

const isInt = (n: number | null, min: number, max: number): n is number =>
  n !== null && Number.isInteger(n) && n >= min && n <= max

function fail(error: string): ApplyResult {
  return { ok: false, error }
}

/** Applies the changes in order to a copy of the plan, checking each one. */
export function applyChanges(state: PlanState, changes: Change[], library: Exercise[]): ApplyResult {
  if (changes.length === 0) return fail('There are no changes to make.')
  if (changes.length > MAX_CHANGES) return fail('That is too many changes at once. Ask for a few at a time.')

  const bySlug = new Map(library.map((e) => [e.slug, e]))
  const byId = new Map(library.map((e) => [e.id, e]))
  const name = (id: string) => byId.get(id)?.name ?? 'that exercise'
  const days = state.days.map((d) => ({ ...d, targets: d.targets.map((t) => ({ ...t })) }))
  const originalDays = new Set(state.days.map((d) => d.day_index))
  let runs = state.runs ? [...state.runs] : null
  const changed = new Set<string>()
  let runsChanged = false
  const lines: string[] = []

  const dayAt = (index: number) => days.find((d) => d.day_index === index)
  const findIn = (day: EditableDay, slug: string | null) => {
    const ex = slug ? bySlug.get(slug) : undefined
    const i = ex ? day.targets.findIndex((t) => t.exercise_id === ex.id) : -1
    return { ex, i }
  }
  const freeLabel = (day: EditableDay) =>
    SUPERSET_LABELS.find((l) => !day.targets.some((t) => t.superset === l)) ?? null

  for (const c of changes) {
    if (!isInt(c.day, 0, 6)) return fail('One change named a day that does not exist.')
    const weekday = WEEKDAYS[c.day]

    if (c.op === 'set_run') {
      if (runs === null) return fail('Build a plan with the trainer first, then runs can be changed here.')
      if (!c.run_kind) return fail(`The change for ${weekday}'s run was missing the kind of run.`)
      const before = runs.find((r) => r.day_index === c.day)
      runs = runs.filter((r) => r.day_index !== c.day)
      if (c.run_kind !== 'none') runs = [...runs, { day_index: c.day, kind: c.run_kind }]
      runs.sort((a, b) => a.day_index - b.day_index)
      runsChanged = true
      lines.push(
        c.run_kind === 'none'
          ? `${weekday}: take off the ${before ? RUN_KIND_LABELS[before.kind].toLowerCase() + ' ' : ''}run`
          : before
            ? `${weekday}: ${RUN_KIND_LABELS[before.kind].toLowerCase()} run becomes a ${RUN_KIND_LABELS[c.run_kind].toLowerCase()} run`
            : `${weekday}: add a ${RUN_KIND_LABELS[c.run_kind].toLowerCase()} run`
      )
      continue
    }

    const day = dayAt(c.day)
    if (!day) return fail(`There is no workout on ${weekday} in your plan.`)

    if (c.op === 'move_day') {
      if (!isInt(c.to_day, 0, 6) || c.to_day === c.day) return fail(`The move for ${weekday} needs a different day.`)
      if (dayAt(c.to_day) || originalDays.has(c.to_day)) {
        return fail(`${WEEKDAYS[c.to_day]} already has a workout. Move days only to an empty day.`)
      }
      day.day_index = c.to_day
      changed.add(day.id)
      lines.push(`Move ${day.name} from ${weekday} to ${WEEKDAYS[c.to_day]}`)
      continue
    }

    const { ex, i } = findIn(day, c.exercise)
    const label = `${weekday} (${day.name})`

    if (c.op === 'add_exercise') {
      if (!ex) return fail("One suggested exercise isn't in your library.")
      if (i >= 0) return fail(`${ex.name} is already on ${weekday}.`)
      if (day.targets.length >= LIMITS.exercisesPerDay) return fail(`${weekday} is already full.`)
      const sets = c.sets ?? DEFAULT_TARGET.target_sets
      const repMin = c.rep_min ?? DEFAULT_TARGET.rep_min
      const repMax = c.rep_max ?? Math.max(repMin, DEFAULT_TARGET.rep_max)
      const target: TargetExercise = {
        exercise_id: ex.id,
        order: 0,
        target_sets: sets,
        rep_min: repMin,
        rep_max: repMax,
        rir_target: c.rir ?? DEFAULT_TARGET.rir_target,
        rest_sec: c.rest_sec ?? 90,
        superset: null,
      }
      const after = findIn(day, c.other).i
      // Inserting inside a superset would split it, so go after the pair.
      let at = after >= 0 ? after + 1 : day.targets.length
      if (at < day.targets.length && day.targets[at].superset && day.targets[at].superset === day.targets[at - 1]?.superset) at++
      day.targets.splice(at, 0, target)
      changed.add(day.id)
      lines.push(`${label}: add ${ex.name}, ${sets} × ${repMin}–${repMax}`)
      continue
    }

    if (!ex || i < 0) return fail(`One change was about an exercise that isn't on ${weekday}.`)
    const current = day.targets[i]

    switch (c.op) {
      case 'swap_exercise': {
        const next = c.other ? bySlug.get(c.other) : undefined
        if (!next) return fail("The suggested replacement isn't in your library.")
        if (day.targets.some((t) => t.exercise_id === next.id)) return fail(`${next.name} is already on ${weekday}.`)
        day.targets[i] = { ...current, exercise_id: next.id }
        lines.push(`${label}: swap ${ex.name} for ${next.name}`)
        break
      }
      case 'remove_exercise': {
        if (day.targets.length <= 1) return fail(`${weekday} needs at least one exercise. Ask to remove the day instead.`)
        day.targets.splice(i, 1)
        lines.push(`${label}: remove ${ex.name}`)
        break
      }
      case 'set_prescription': {
        const before = `${current.target_sets} × ${current.rep_min}–${current.rep_max}`
        const next = { ...current }
        if (c.sets !== null) next.target_sets = c.sets
        if (c.rep_min !== null) next.rep_min = c.rep_min
        if (c.rep_max !== null) next.rep_max = c.rep_max
        if (c.rir !== null) next.rir_target = c.rir
        if (c.rest_sec !== null) next.rest_sec = c.rest_sec
        day.targets[i] = next
        const parts = [`${next.target_sets} × ${next.rep_min}–${next.rep_max}`]
        if (c.rir !== null) parts.push(`RIR ${next.rir_target}`)
        if (c.rest_sec !== null) parts.push(`rest ${next.rest_sec} s`)
        lines.push(`${label}: ${ex.name} ${parts.join(', ')} (was ${before})`)
        break
      }
      case 'pair_superset': {
        const partner = findIn(day, c.other)
        if (!partner.ex || partner.i < 0 || partner.i === i) {
          return fail(`The superset partner for ${ex.name} isn't on ${weekday}.`)
        }
        const letter = freeLabel(day)
        if (!letter) return fail(`${weekday} has no room for another superset.`)
        // Break any existing pairs these two were in, then put the partner right after.
        for (const t of day.targets) {
          if (t.superset && (t.superset === current.superset || t.superset === day.targets[partner.i].superset)) {
            t.superset = null
          }
        }
        const [moved] = day.targets.splice(partner.i, 1)
        const first = day.targets.findIndex((t) => t.exercise_id === ex.id)
        const pairRest = Math.max(day.targets[first].rest_sec, moved.rest_sec)
        day.targets[first] = { ...day.targets[first], superset: letter, rest_sec: SUPERSET_TRANSITION_SEC }
        day.targets.splice(first + 1, 0, { ...moved, superset: letter, rest_sec: pairRest })
        lines.push(`${label}: superset ${ex.name} with ${partner.ex.name}`)
        break
      }
      case 'unpair_superset': {
        if (!current.superset) return fail(`${ex.name} isn't in a superset on ${weekday}.`)
        const letter = current.superset
        const members = day.targets.filter((t) => t.superset === letter)
        const rest = Math.max(...members.map((t) => t.rest_sec))
        for (const t of day.targets) {
          if (t.superset === letter) Object.assign(t, { superset: null, rest_sec: rest })
        }
        const other = members.find((t) => t.exercise_id !== current.exercise_id)
        lines.push(`${label}: do ${ex.name}${other ? ` and ${name(other.exercise_id)}` : ''} as straight sets`)
        break
      }
    }
    changed.add(day.id)
  }

  // Tidy and check every changed day against the same rules as the Program Builder.
  for (const day of days) {
    if (!changed.has(day.id)) continue
    day.targets = normalizeSupersets(day.targets.map((t, order) => ({ ...t, order })))
    const check = targetExercisesSchema.safeParse(day.targets)
    if (!check.success) {
      const issue = check.error.issues[0]
      const field = String(issue?.path.at(-1) ?? '')
      const hint =
        field === 'target_sets'
          ? `Sets need to be ${LIMITS.sets.min} to ${LIMITS.sets.max}.`
          : field === 'rep_min' || field === 'rep_max'
            ? `Reps need to be ${LIMITS.reps.min} to ${LIMITS.reps.max}, with the top of the range at least the bottom.`
            : field === 'rir_target'
              ? `RIR needs to be ${LIMITS.rir.min} to ${LIMITS.rir.max}, in steps of 0.5.`
              : field === 'rest_sec'
                ? `Rest needs to be ${LIMITS.restSec.min} to ${LIMITS.restSec.max} seconds.`
                : (issue?.message ?? 'Something in it is out of range.')
      return fail(`That change to ${WEEKDAYS[day.day_index]} doesn't fit the plan's limits. ${hint}`)
    }
  }

  const times = days
    .filter((d) => changed.has(d.id))
    .map((d) => ({
      day_index: d.day_index,
      name: d.name,
      before: estimateMinutes(state.days.find((o) => o.id === d.id)!.targets),
      after: estimateMinutes(d.targets),
    }))

  return { ok: true, days, runs, changedDayIds: [...changed], runsChanged, lines, times }
}
