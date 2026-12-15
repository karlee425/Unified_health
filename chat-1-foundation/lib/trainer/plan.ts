import type { Exercise } from '@/lib/fitness/types'
import { SUPERSET_LABELS, type SplitType, type TargetExercise } from '@/lib/fitness/program'
import type { PlannedRunKind } from '@/lib/fitness/runs'
import type { MovementPattern, MuscleGroup } from '@/lib/fitness/vocab'
import type { Equipment, PrimaryGoal } from '@/lib/onboarding/options'
import type { Emphasis, ExperienceLevel, PlannedRun, TrainerInput } from './options'

/**
 * The personal trainer's rules engine. Pure functions only: the same answers
 * and exercise library always give the same plan, so it can be tested.
 *
 * The rules follow the research summarised in TRAINING_EVIDENCE below: each
 * muscle about twice a week, roughly 10 to 20 hard sets per muscle per week
 * depending on experience, most sets 1 to 3 reps short of failure, heavier
 * reps on the big lifts for strength, and longer rests on compound lifts.
 * Non-competing exercises are paired into supersets so more work fits the
 * session, and leg-heavy days are kept away from the day before hard runs.
 */

/* ------------------------------------------------------------ day templates */

type Role = 'compound' | 'accessory'

interface Slot {
  /** Movement patterns that can fill the slot, best first. */
  patterns: MovementPattern[]
  role: Role
  /** Prefer exercises whose primary muscle is this one (e.g. glute-biased lunges). */
  prefer?: MuscleGroup
  /** Set by the emphasis: the slot gets one extra set. */
  emphasised?: boolean
  /** Prefer exercises whose name matches (e.g. kettlebell swings on the functional day). */
  like?: RegExp
  /** Overrides the goal's prescription (e.g. carries are counted in steps). */
  rx?: Partial<Prescription>
}

type DayKind = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'legs' | 'glutes' | 'arms' | 'functional'

interface DayTemplate {
  name: string
  kind: DayKind
  slots: Slot[]
}

const C = (patterns: MovementPattern[], prefer?: MuscleGroup): Slot => ({ patterns, role: 'compound', prefer })
const A = (patterns: MovementPattern[], prefer?: MuscleGroup): Slot => ({ patterns, role: 'accessory', prefer })
const F = (patterns: MovementPattern[], role: Role, like?: RegExp, rx?: Partial<Prescription>): Slot => ({
  patterns,
  role,
  like,
  rx,
})

const CORE: MovementPattern[] = ['core_anti_extension', 'core_flexion', 'core_rotation']

const TEMPLATES = {
  fullA: {
    name: 'Full body A',
    kind: 'full',
    slots: [
      C(['squat']),
      C(['horizontal_push'], 'chest'),
      C(['horizontal_pull']),
      A(['knee_flexion', 'hinge']),
      A(['lateral_raise']),
      A(CORE),
      A(['elbow_flexion']),
    ],
  },
  fullB: {
    name: 'Full body B',
    kind: 'full',
    slots: [
      C(['hinge']),
      C(['vertical_push']),
      C(['vertical_pull', 'horizontal_pull']),
      C(['lunge']),
      A(['elbow_flexion']),
      A(['elbow_extension']),
      A(CORE),
    ],
  },
  fullC: {
    name: 'Full body C',
    kind: 'full',
    slots: [
      C(['hip_thrust', 'hinge']),
      C(['horizontal_push'], 'chest'),
      C(['vertical_pull', 'horizontal_pull']),
      A(['knee_extension', 'squat']),
      A(['rear_delt_fly']),
      A(['calf_raise']),
      A(['elbow_extension']),
    ],
  },
  upperA: {
    name: 'Upper A',
    kind: 'upper',
    slots: [
      C(['horizontal_push'], 'chest'),
      C(['horizontal_pull']),
      C(['vertical_push']),
      C(['vertical_pull', 'horizontal_pull']),
      A(['lateral_raise']),
      A(['elbow_flexion']),
      A(['elbow_extension']),
      A(['rear_delt_fly']),
    ],
  },
  upperB: {
    name: 'Upper B',
    kind: 'upper',
    slots: [
      C(['vertical_pull', 'horizontal_pull']),
      C(['horizontal_push'], 'chest'),
      C(['horizontal_pull']),
      A(['chest_fly', 'horizontal_push'], 'chest'),
      A(['rear_delt_fly']),
      A(['elbow_extension']),
      A(['elbow_flexion']),
      A(['lateral_raise']),
    ],
  },
  lowerA: {
    name: 'Lower A',
    kind: 'lower',
    slots: [
      C(['squat']),
      C(['hinge']),
      C(['lunge']),
      A(['knee_flexion']),
      A(['calf_raise']),
      A(CORE),
      A(['hip_abduction']),
    ],
  },
  lowerB: {
    name: 'Lower B',
    kind: 'lower',
    slots: [
      C(['hinge']),
      C(['squat', 'lunge']),
      C(['hip_thrust']),
      A(['knee_extension']),
      A(['knee_flexion']),
      A(CORE),
      A(['calf_raise']),
    ],
  },
  push: {
    name: 'Push',
    kind: 'push',
    slots: [
      C(['horizontal_push'], 'chest'),
      C(['vertical_push']),
      A(['chest_fly', 'horizontal_push'], 'chest'),
      A(['lateral_raise']),
      A(['elbow_extension']),
    ],
  },
  pull: {
    name: 'Pull',
    kind: 'pull',
    slots: [
      C(['vertical_pull', 'horizontal_pull']),
      C(['horizontal_pull']),
      A(['pullover', 'vertical_pull']),
      A(['rear_delt_fly']),
      A(['elbow_flexion']),
    ],
  },
  legs: {
    name: 'Legs',
    kind: 'legs',
    slots: [
      C(['squat']),
      C(['hinge']),
      C(['lunge', 'hip_thrust']),
      A(['knee_flexion']),
      A(['knee_extension']),
      A(['calf_raise']),
    ],
  },
  glutes: {
    name: 'Glutes and hamstrings',
    kind: 'glutes',
    slots: [
      C(['hip_thrust']),
      C(['lunge'], 'glutes'),
      A(['hip_extension', 'back_extension', 'hinge']),
      A(['hip_abduction']),
      A(['knee_flexion']),
      A(CORE),
    ],
  },
  arms: {
    name: 'Shoulders and arms',
    kind: 'arms',
    slots: [
      C(['vertical_push']),
      A(['lateral_raise']),
      A(['rear_delt_fly']),
      A(['elbow_flexion']),
      A(['elbow_extension']),
      A(['chest_fly', 'horizontal_push'], 'chest'),
    ],
  },
  functional: {
    name: 'Functional fitness',
    kind: 'functional',
    slots: [
      F(['hinge'], 'compound', /swing/i),
      F(['squat'], 'compound', /goblet/i),
      F(['horizontal_push', 'vertical_push'], 'compound', /push-up|press/i),
      F(['horizontal_pull'], 'compound', /kettlebell|single-arm|inverted/i),
      F(['lunge'], 'compound', /step-up|reverse|walking/i),
      F(['carry'], 'accessory', /farmer|suitcase/i, { rep_min: 20, rep_max: 30, rir: null }),
      F(['core_rotation', 'core_anti_extension'], 'accessory', /pallof|side plank|dead bug|plank/i),
    ],
  },
} satisfies Record<string, DayTemplate>

type TemplateKey = keyof typeof TEMPLATES

/** Which split, and which day templates in week order, for a number of training days. */
export function chooseSplit(days: number, emphasis: Emphasis): { split: SplitType; templates: TemplateKey[] } {
  switch (days) {
    case 2:
      return { split: 'full_body', templates: ['fullA', 'fullB'] }
    case 3:
      return { split: 'full_body', templates: ['fullA', 'fullB', 'fullC'] }
    case 4:
      return { split: 'upper_lower', templates: ['upperA', 'lowerA', 'upperB', 'lowerB'] }
    case 5: {
      const extra: TemplateKey = emphasis === 'upper' ? 'arms' : emphasis === 'balanced' ? 'fullC' : 'glutes'
      return { split: 'upper_lower', templates: ['upperA', 'lowerA', 'upperB', 'lowerB', extra] }
    }
    default:
      return { split: 'push_pull_legs', templates: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] }
  }
}

/** How much a day loads the legs: 1 for a leg day, less for mixed days. */
const LEG_LOAD: Record<DayKind, number> = {
  lower: 1,
  legs: 1,
  glutes: 1,
  full: 0.6,
  functional: 0.5,
  upper: 0,
  push: 0,
  pull: 0,
  arms: 0,
}

const LOWER_KINDS: DayKind[] = ['full', 'lower', 'legs', 'glutes']
const UPPER_KINDS: DayKind[] = ['full', 'upper', 'push', 'pull', 'arms']

/** Adds the emphasis to a day: an extra slot where it fits, and extra sets on matching slots. */
export function applyEmphasis(template: DayTemplate, emphasis: Emphasis): DayTemplate {
  const slots = template.slots.map((s) => ({ ...s, patterns: [...s.patterns] }))
  const has = (p: MovementPattern) => slots.some((s) => s.patterns[0] === p)
  const mark = (patterns: MovementPattern[]) =>
    slots.forEach((s) => {
      if (patterns.includes(s.patterns[0])) s.emphasised = true
    })

  if (emphasis === 'glutes' && LOWER_KINDS.includes(template.kind)) {
    slots.forEach((s) => {
      if (s.patterns[0] === 'lunge') s.prefer = 'glutes'
    })
    if (!has('hip_thrust') && template.kind !== 'full') slots.splice(1, 0, C(['hip_thrust']))
    if (!has('hip_abduction')) slots.push(A(['hip_abduction']))
    mark(['hip_thrust', 'lunge', 'hip_abduction', 'hip_extension'])
  } else if (emphasis === 'lower' && LOWER_KINDS.includes(template.kind)) {
    if (!has('knee_extension') && template.kind !== 'full') slots.push(A(['knee_extension']))
    mark(['squat', 'lunge', 'knee_flexion', 'knee_extension', 'hip_thrust'])
  } else if (emphasis === 'upper' && UPPER_KINDS.includes(template.kind)) {
    if (!has('lateral_raise') && template.kind !== 'full') slots.push(A(['lateral_raise']))
    mark(['lateral_raise', 'vertical_pull', 'horizontal_pull', 'elbow_flexion', 'elbow_extension'])
  }
  return { ...template, slots }
}

/* ------------------------------------------------------------ prescriptions */

interface Prescription {
  rep_min: number
  rep_max: number
  rir: number | null
  rest_sec: number
}

const PRESCRIPTIONS: Record<PrimaryGoal, Record<Role, Prescription>> = {
  strength: {
    compound: { rep_min: 4, rep_max: 6, rir: 2, rest_sec: 180 },
    accessory: { rep_min: 8, rep_max: 12, rir: 2, rest_sec: 90 },
  },
  hypertrophy: {
    compound: { rep_min: 6, rep_max: 10, rir: 2, rest_sec: 150 },
    accessory: { rep_min: 10, rep_max: 15, rir: 1, rest_sec: 90 },
  },
  fat_loss: {
    compound: { rep_min: 6, rep_max: 10, rir: 2, rest_sec: 120 },
    accessory: { rep_min: 10, rep_max: 15, rir: 1, rest_sec: 75 },
  },
  endurance: {
    compound: { rep_min: 8, rep_max: 12, rir: 2, rest_sec: 90 },
    accessory: { rep_min: 12, rep_max: 20, rir: 2, rest_sec: 60 },
  },
  maintenance: {
    compound: { rep_min: 6, rep_max: 10, rir: 2, rest_sec: 120 },
    accessory: { rep_min: 10, rep_max: 15, rir: 2, rest_sec: 90 },
  },
}

/**
 * The functional day is about moving well under moderate load and keeping the
 * heart rate up, whatever the main goal: moderate reps, a few reps in reserve,
 * short rests.
 */
const FUNCTIONAL_RX: Record<Role, Prescription> = {
  compound: { rep_min: 8, rep_max: 12, rir: 3, rest_sec: 75 },
  accessory: { rep_min: 10, rep_max: 15, rir: 2, rest_sec: 60 },
}

/** Reps, effort and rest for a slot. New lifters stay a rep further from failure while they learn. */
export function prescribe(
  goal: PrimaryGoal,
  role: Role,
  experience: ExperienceLevel,
  functional = false
): Prescription {
  const base = functional ? FUNCTIONAL_RX[role] : PRESCRIPTIONS[goal][role]
  const rir = base.rir !== null && experience === 'beginner' ? Math.min(base.rir + 1, 3) : base.rir
  return { ...base, rir }
}

/** Working sets per slot before the time budget is applied. */
export function baseSets(goal: PrimaryGoal, role: Role, experience: ExperienceLevel): number {
  if (goal === 'maintenance') return 2
  if (experience === 'advanced') return role === 'compound' ? 4 : 3
  if (experience === 'beginner') return role === 'compound' ? 3 : 2
  return 3
}

/* -------------------------------------------------------- exercise picking */

const EQUIPMENT_RANK: Record<ExperienceLevel | 'accessory' | 'functional', Equipment[]> = {
  functional: ['kettlebell', 'dumbbell', 'bodyweight', 'cable', 'barbell', 'machine'],
  // Machines and dumbbells first for new lifters: easier to learn and to load safely.
  beginner: ['machine', 'dumbbell', 'cable', 'barbell', 'kettlebell', 'bodyweight'],
  intermediate: ['barbell', 'dumbbell', 'machine', 'cable', 'kettlebell', 'bodyweight'],
  advanced: ['barbell', 'dumbbell', 'machine', 'cable', 'kettlebell', 'bodyweight'],
  accessory: ['cable', 'machine', 'dumbbell', 'kettlebell', 'barbell', 'bodyweight'],
}

const DEMANDING = /nordic|sissy|pistol|deficit|glute-ham|muscle-up|dragon flag|ab wheel/i

/** Exercises the person can do with what they have (bodyweight is always available). */
export function availableExercises(library: Exercise[], equipment: Equipment[]): Exercise[] {
  const have = new Set<Equipment>([...equipment, 'bodyweight'])
  return library.filter((e) => have.has(e.equipment_required))
}

function pickExercise(
  slot: Slot,
  pool: Exercise[],
  usedToday: Set<string>,
  usedThisWeek: Map<string, number>,
  experience: ExperienceLevel,
  functional = false
): Exercise | null {
  const rank = EQUIPMENT_RANK[functional ? 'functional' : slot.role === 'compound' ? experience : 'accessory']
  let best: { ex: Exercise; score: number } | null = null

  for (const ex of pool) {
    if (usedToday.has(ex.id)) continue
    const patternIndex = slot.patterns.indexOf(ex.movement_pattern)
    if (patternIndex < 0) continue

    const equipmentIndex = rank.indexOf(ex.equipment_required)
    const score =
      patternIndex * 100 +
      // Repeating the same lift twice a week is fine, but variety is preferred when there is a choice.
      (usedThisWeek.get(ex.id) ?? 0) * 40 +
      (slot.prefer && ex.primary_muscle_group !== slot.prefer ? 25 : 0) +
      (slot.like && !slot.like.test(ex.name) ? 30 : 0) +
      // Single-leg and specialty variations are good, but the plain version is a better default.
      (ex.is_custom ? 2 : 0) +
      equipmentIndex * 5 +
      (/single|one-arm|single-arm|unilateral/i.test(ex.name) ? 3 : 0) +
      // Demanding bodyweight moves are great later on, but a poor default for most people.
      (DEMANDING.test(ex.name) ? (experience === 'beginner' ? 60 : 12) : 0)

    if (!best || score < best.score || (score === best.score && ex.slug < best.ex.slug)) {
      best = { ex, score }
    }
  }
  return best?.ex ?? null
}

/* ------------------------------------------------------------- time budget */

/** Rough working time per set: about 45 s under load plus the rest. */
const SECONDS_PER_SET_WORK = 45
const SECONDS_PER_EXERCISE_SETUP = 60
const WARM_UP_MINUTES = 5
/** Lighter ramp-up sets before the day's first lift. */
const RAMP_UP_MINUTES = 2
const MIN_EXERCISES_PER_DAY = 3
/** Moving from the first exercise of a superset to the second. */
export const SUPERSET_TRANSITION_SEC = 15

export function estimateMinutes(targets: Pick<TargetExercise, 'target_sets' | 'rest_sec'>[]): number {
  if (targets.length === 0) return 0
  const seconds = targets.reduce(
    (sum, t) => sum + SECONDS_PER_EXERCISE_SETUP + t.target_sets * (SECONDS_PER_SET_WORK + t.rest_sec),
    0
  )
  return Math.round(WARM_UP_MINUTES + RAMP_UP_MINUTES + seconds / 60)
}

interface Planned {
  exercise: Exercise
  role: Role
  emphasised?: boolean
  /** Exercises sharing a group number are a superset; applied by withSupersets. */
  group?: number
  /** Rest as prescribed, before any superset changes it. */
  target: TargetExercise
}

/* --------------------------------------------------------------- supersets */

type Region = 'legs' | 'push' | 'pull' | 'core'

const REGION: Record<MuscleGroup, Region> = {
  quads: 'legs',
  hamstrings: 'legs',
  glutes: 'legs',
  adductors: 'legs',
  abductors: 'legs',
  calves: 'legs',
  chest: 'push',
  front_delts: 'push',
  side_delts: 'push',
  triceps: 'push',
  lats: 'pull',
  upper_back: 'pull',
  rear_delts: 'pull',
  biceps: 'pull',
  traps: 'pull',
  forearms: 'pull',
  abs: 'core',
  obliques: 'core',
  lower_back: 'core',
}

/** Small leg muscles that can share a superset with bigger leg work without competing. */
const SMALL_LEG: MuscleGroup[] = ['calves', 'abductors', 'adductors']

/**
 * Two exercises can share a superset when they don't lean on the same
 * muscles, so neither set suffers: push with pull, upper with lower, core
 * with anything, or a small leg muscle with a big one.
 */
export function canSuperset(a: Exercise, b: Exercise): boolean {
  if (a.primary_muscle_group === b.primary_muscle_group || a.movement_pattern === b.movement_pattern) return false
  const ra = REGION[a.primary_muscle_group]
  const rb = REGION[b.primary_muscle_group]
  if (ra !== rb) return true
  return ra === 'legs' && (SMALL_LEG.includes(a.primary_muscle_group) || SMALL_LEG.includes(b.primary_muscle_group))
}

/** Pairs eligible exercises greedily in order, moving each partner next to its first exercise. */
function pairUp(list: Planned[], eligible: (p: Planned, index: number) => boolean, nextGroup: { n: number }) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].group !== undefined || !eligible(list[i], i)) continue
    for (let j = i + 1; j < list.length; j++) {
      if (list[j].group !== undefined || !eligible(list[j], j)) continue
      if (!canSuperset(list[i].exercise, list[j].exercise)) continue
      const [partner] = list.splice(j, 1)
      list.splice(i + 1, 0, partner)
      list[i].group = list[i + 1].group = nextGroup.n++
      break
    }
  }
}

/**
 * Turns the groups into lettered supersets with their rests: the first
 * exercise gets a short transition, the second the rest for the pair. A group
 * left with one exercise (its partner was dropped) goes back to normal.
 */
export function withSupersets(list: Planned[]): TargetExercise[] {
  const out: TargetExercise[] = list.map((p, order) => ({ ...p.target, order, superset: null }))
  let letter = 0
  for (let i = 0; i < list.length - 1; i++) {
    const g = list[i].group
    if (g === undefined || list[i + 1].group !== g || letter >= SUPERSET_LABELS.length) continue
    const label = SUPERSET_LABELS[letter++]
    const both = [list[i], list[i + 1]]
    const longest = Math.max(...both.map((p) => p.target.rest_sec))
    // Each muscle already rests while the other exercise is done, so compound pairs need a bit less.
    const pairRest = both.some((p) => p.role === 'compound') ? Math.max(90, longest - 45) : longest
    out[i] = { ...out[i], superset: label, rest_sec: SUPERSET_TRANSITION_SEC }
    out[i + 1] = { ...out[i + 1], superset: label, rest_sec: pairRest }
    i++
  }
  return out
}

/** Trims accessory sets, then compound sets, then the last accessories until the day fits. */
export function fitToTime(planned: Planned[], minutes: number): Planned[] {
  const list = planned.map((p) => ({ ...p, target: { ...p.target } }))
  const fits = () => estimateMinutes(withSupersets(list)) <= minutes

  const trim = (role: Role, floor: number) => {
    for (let i = list.length - 1; i >= 0 && !fits(); i--) {
      if (list[i].role === role && list[i].target.target_sets > floor) list[i].target.target_sets -= 1
    }
  }

  const dropLastAccessory = (keep: number) => {
    if (list.length <= keep) return false
    // Emphasis work is what the person asked for, so it goes last. An
    // accessory in a superset costs little time, so unpaired ones go first.
    const paired = (p: Planned) => list.filter((o) => o.group !== undefined && o.group === p.group).length === 2
    const order: Array<(p: Planned) => boolean> = [
      (p) => !p.emphasised && !paired(p),
      (p) => !paired(p),
      (p) => !p.emphasised,
      () => true,
    ]
    for (const test of order) {
      const last = list.findLastIndex((p) => p.role === 'accessory' && test(p))
      if (last >= 0) {
        list.splice(last, 1)
        return true
      }
    }
    return false
  }

  // Fewer exercises done properly beat many exercises at minimum sets, so
  // accessories are trimmed, then dropped, before the main lifts lose sets.
  for (let pass = 0; pass < 3 && !fits(); pass++) trim('accessory', 2)
  while (!fits() && dropLastAccessory(MIN_EXERCISES_PER_DAY + 1)) {
    /* keep dropping */
  }
  for (let pass = 0; pass < 3 && !fits(); pass++) trim('compound', 2)
  while (!fits() && dropLastAccessory(MIN_EXERCISES_PER_DAY)) {
    /* keep dropping */
  }
  while (!fits() && list.length > MIN_EXERCISES_PER_DAY) list.pop()
  return list
}

/* ---------------------------------------------------- runs and day order */

/** How hard a run is on the legs the next day. */
const RUN_STRESS: Record<PlannedRunKind, number> = { long: 1, tempo: 1, moderate: 0.5, easy: 0.2 }

/**
 * A score for one way of placing the lifting days around the runs; lower is
 * better. Heavy leg work the day before a long or tempo run costs the most
 * (tired legs make the key run worse), then the day after a long run, then
 * the same day. Back-to-back leg days are avoided too.
 */
export function scheduleCost(
  kinds: Array<{ day_index: number; kind: DayKind }>,
  runs: PlannedRun[]
): number {
  const runOn = new Map(runs.map((r) => [r.day_index, RUN_STRESS[r.kind]]))
  const legsOn = new Map(kinds.map((k) => [k.day_index, LEG_LOAD[k.kind]]))
  let cost = 0
  for (const { day_index: d, kind } of kinds) {
    const legs = LEG_LOAD[kind]
    if (legs === 0) continue
    cost += 10 * legs * (runOn.get((d + 1) % 7) ?? 0)
    cost += 4 * legs * (runOn.get((d + 6) % 7) ?? 0)
    cost += 3 * legs * (runOn.get(d) ?? 0)
    const next = legsOn.get((d + 1) % 7) ?? 0
    if (legs >= 0.6 && next >= 0.6) cost += 5
  }
  return cost
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items]
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest])
  )
}

/**
 * Puts the split's days on the person's weekdays so leg days stay clear of
 * the hard runs. With no runs the usual order is kept. Ties keep the usual
 * order as closely as possible, so the plan only moves days when it helps.
 */
export function arrangeDays(
  templates: TemplateKey[],
  weekdays: number[],
  runs: PlannedRun[],
  fixed: Array<{ day_index: number; kind: DayKind }> = []
): TemplateKey[] {
  if (runs.length === 0 || templates.length > 7) return templates
  let best = { order: templates, cost: Infinity }
  for (const perm of permutations(templates.map((_, i) => i))) {
    const kinds = [...fixed, ...perm.map((t, i) => ({ day_index: weekdays[i], kind: TEMPLATES[templates[t]].kind }))]
    const drift = perm.reduce((sum, t, i) => sum + Math.abs(t - i), 0) * 0.01
    const cost = scheduleCost(kinds, runs) + drift
    if (cost < best.cost - 1e-9) best = { order: perm.map((t) => templates[t]), cost }
  }
  return best.order
}

/* -------------------------------------------------------------- the plan */

export interface PlannedDay {
  day_index: number
  name: string
  estimated_minutes: number
  targets: TargetExercise[]
}

export interface TrainingPlan {
  name: string
  goal: PrimaryGoal
  split: SplitType
  days: PlannedDay[]
  /** Slots that had no exercise for the person's equipment. */
  unfilled: string[]
}

export function buildTrainingPlan(
  input: TrainerInput,
  library: Exercise[],
  planName = 'Trainer plan'
): TrainingPlan {
  const pool = availableExercises(library, input.equipment)
  const functionalDay = input.functional_day ?? null
  const runs = input.runs ?? []
  const liftDays = input.training_days.filter((d) => d !== functionalDay)
  const { split, templates } = chooseSplit(liftDays.length, input.emphasis)
  const fixed = functionalDay === null ? [] : [{ day_index: functionalDay, kind: 'functional' as const }]
  const ordered = arrangeDays(templates, liftDays, runs, fixed)

  const schedule: Array<{ day_index: number; key: TemplateKey }> = [
    ...ordered.map((key, i) => ({ day_index: liftDays[i], key })),
    ...(functionalDay === null ? [] : [{ day_index: functionalDay, key: 'functional' as const }]),
  ].sort((a, b) => a.day_index - b.day_index)

  const usedThisWeek = new Map<string, number>()
  const unfilled: string[] = []

  const days = schedule.map(({ day_index, key }): PlannedDay => {
    const functional = key === 'functional'
    const template = functional ? TEMPLATES.functional : applyEmphasis(TEMPLATES[key], input.emphasis)
    const usedToday = new Set<string>()
    const planned: Planned[] = []

    for (const slot of template.slots) {
      const exercise = pickExercise(slot, pool, usedToday, usedThisWeek, input.experience, functional)
      if (!exercise) {
        unfilled.push(`${template.name}: ${slot.patterns[0].replace(/_/g, ' ')}`)
        continue
      }
      usedToday.add(exercise.id)
      usedThisWeek.set(exercise.id, (usedThisWeek.get(exercise.id) ?? 0) + 1)

      const rx = { ...prescribe(input.goal, slot.role, input.experience, functional), ...slot.rx }
      // The day's first lift is its main lift and gets an extra set (not for maintenance or the functional day).
      const isMainLift =
        planned.length === 0 && slot.role === 'compound' && input.goal !== 'maintenance' && !functional
      const extra = (slot.emphasised ? 1 : 0) + (isMainLift ? 1 : 0)
      const sets = functional
        ? input.goal === 'maintenance'
          ? 2
          : 3
        : Math.min(baseSets(input.goal, slot.role, input.experience) + extra, 5)
      planned.push({
        exercise,
        role: slot.role,
        emphasised: slot.emphasised,
        target: {
          exercise_id: exercise.id,
          order: planned.length,
          target_sets: sets,
          rep_min: rx.rep_min,
          rep_max: rx.rep_max,
          rir_target: rx.rir,
          rest_sec: rx.rest_sec,
        },
      })
    }

    // Accessories are paired into supersets. The functional day pairs
    // everything, circuit style. If the day still runs long, the lifts after
    // the main lift are paired too (with each other or with an accessory that
    // works something else), before anything is cut.
    const group = { n: 0 }
    if (functional) {
      pairUp(planned, () => true, group)
    } else {
      pairUp(planned, (p) => p.role === 'accessory', group)
      if (estimateMinutes(withSupersets(planned)) > input.session_minutes) {
        const regroup = planned.filter((p) => p.group !== undefined && p.role === 'accessory')
        // Break accessory pairs so each accessory can carry a compound instead.
        for (const p of regroup) p.group = undefined
        pairUp(planned, (p, i) => p.role === 'compound' && i > 0, group)
        pairUp(planned, (p, i) => i > 0, group)
      }
    }

    const targets = withSupersets(fitToTime(planned, input.session_minutes))
    return {
      day_index,
      name: template.name,
      estimated_minutes: estimateMinutes(targets),
      targets,
    }
  })

  return { name: planName, goal: input.goal, split, days, unfilled }
}

/* ---------------------------------------------------------- weekly volume */

/** Muscle groups shown in the weekly summary, with the muscles that count toward each. */
export const VOLUME_GROUPS: ReadonlyArray<{ key: string; label: string; muscles: MuscleGroup[] }> = [
  { key: 'quads', label: 'Quads', muscles: ['quads'] },
  { key: 'hamstrings', label: 'Hamstrings', muscles: ['hamstrings'] },
  { key: 'glutes', label: 'Glutes', muscles: ['glutes'] },
  { key: 'chest', label: 'Chest', muscles: ['chest'] },
  { key: 'back', label: 'Back', muscles: ['lats', 'upper_back'] },
  { key: 'shoulders', label: 'Shoulders', muscles: ['front_delts', 'side_delts', 'rear_delts'] },
  { key: 'biceps', label: 'Biceps', muscles: ['biceps'] },
  { key: 'triceps', label: 'Triceps', muscles: ['triceps'] },
]

/**
 * Hard sets per week for each group: a set counts fully for its primary
 * muscle and half for each secondary muscle, a common convention in the
 * volume research. A muscle counts once per set even if listed twice.
 */
export function weeklyVolume(
  days: Array<{ targets: Pick<TargetExercise, 'exercise_id' | 'target_sets'>[] }>,
  library: Exercise[]
): Record<string, number> {
  const byId = new Map(library.map((e) => [e.id, e]))
  const totals: Record<string, number> = Object.fromEntries(VOLUME_GROUPS.map((g) => [g.key, 0]))

  for (const day of days) {
    for (const t of day.targets) {
      const ex = byId.get(t.exercise_id)
      if (!ex) continue
      for (const group of VOLUME_GROUPS) {
        const credit = group.muscles.includes(ex.primary_muscle_group)
          ? 1
          : ex.secondary_muscle_groups.some((m) => group.muscles.includes(m))
            ? 0.5
            : 0
        totals[group.key] += credit * t.target_sets
      }
    }
  }
  for (const key of Object.keys(totals)) totals[key] = Math.round(totals[key] * 2) / 2
  return totals
}

/** The weekly hard-set range the plan aims for, per muscle group. */
export function volumeTarget(goal: PrimaryGoal, experience: ExperienceLevel): { min: number; max: number } {
  if (goal === 'maintenance') return { min: 4, max: 10 }
  if (experience === 'beginner') return { min: 8, max: 14 }
  if (experience === 'advanced') return { min: 12, max: 22 }
  return { min: 10, max: 18 }
}

/** Volume groups an emphasis deliberately pushes above the usual range. */
export const EMPHASIS_GROUPS: Record<Emphasis, string[]> = {
  balanced: [],
  glutes: ['glutes'],
  lower: ['quads', 'hamstrings', 'glutes'],
  upper: ['chest', 'back', 'shoulders', 'biceps', 'triceps'],
}

/** How a group's weekly sets compare with the range, allowing extra for a focus muscle. */
export function volumeStatus(
  sets: number,
  range: { min: number; max: number },
  isFocus: boolean
): 'light' | 'on_target' | 'focus' | 'high' {
  if (sets < range.min) return 'light'
  if (sets <= range.max) return 'on_target'
  return isFocus && sets <= range.max + 8 ? 'focus' : 'high'
}

/* ------------------------------------------------------------ explanation */

export interface Evidence {
  claim: string
  source: string
}

/** Short, plain-language reasons for the rules, with the studies behind them. */
export const TRAINING_EVIDENCE: Record<string, Evidence> = {
  frequency: {
    claim: 'Each muscle is trained about twice a week, which builds more muscle than once a week for the same total work.',
    source: 'Schoenfeld, Ogborn & Krieger (2016), Sports Medicine: meta-analysis of training frequency.',
  },
  volume: {
    claim: 'Weekly sets per muscle sit in the range where more sets keep adding muscle, scaled to your experience so recovery keeps up.',
    source: 'Schoenfeld, Ogborn & Krieger (2017), Journal of Sports Sciences: dose-response of weekly sets and hypertrophy.',
  },
  effort: {
    claim: 'Most sets stop 1 to 3 reps short of failure (the RIR target). That is close enough to drive progress with less fatigue than going to failure every set.',
    source: 'Refalo et al. (2023), Sports Medicine: proximity to failure and muscle hypertrophy.',
  },
  loads: {
    claim: 'Muscle grows across a wide rep range, so most work uses moderate reps; heavier, lower-rep sets are used on the big lifts when strength is the goal.',
    source: 'Schoenfeld, Grgic, Ogborn & Krieger (2017), Journal of Strength and Conditioning Research: low- vs high-load training.',
  },
  rest: {
    claim: 'Compound lifts get longer rests (2 to 3 minutes) so each set stays productive.',
    source: 'Schoenfeld et al. (2016), Journal of Strength and Conditioning Research: longer rest periods and strength and size.',
  },
  progression: {
    claim: 'When you hit the top of the rep range at the target effort, the logger suggests adding weight next time (progressive overload).',
    source: 'American College of Sports Medicine (2009) position stand on progression models in resistance training.',
  },
  supersets: {
    claim: 'Pairing exercises for different muscles (supersets) keeps the same amount of work in less time, so more exercises fit a session without shortening rest where it matters.',
    source: 'Weakley et al. (2017), Journal of Strength and Conditioning Research; Robbins et al. (2010), on paired-set training.',
  },
  running: {
    claim: 'Running and lifting go well together when leg days are kept away from the day before hard runs. Most running stays easy, with one or two harder sessions a week.',
    source: 'Wilson et al. (2012), Journal of Strength and Conditioning Research: concurrent training meta-analysis; Seiler (2010), on intensity distribution in endurance training.',
  },
  cardio: {
    claim: 'Adults do best with 150 to 300 minutes of moderate activity a week, plus strength work on two or more days.',
    source: 'World Health Organization (2020) guidelines on physical activity and sedentary behaviour.',
  },
}

export function cardioAdvice(goal: PrimaryGoal): string {
  switch (goal) {
    case 'fat_loss':
      return 'Add 2 to 3 easy cardio sessions of 20 to 40 minutes (a pace where you can still talk) and aim for a steady daily step count. It raises energy use without eating into recovery from lifting.'
    case 'endurance':
      return 'Run or ride 3 to 4 times a week, with one longer session. Keep about 80% of it easy and 20% hard; the lifting here supports that rather than competing with it.'
    case 'hypertrophy':
    case 'strength':
      return 'One or two easy cardio sessions of 20 to 30 minutes a week are enough for heart health. Keep them away from leg days or keep them easy.'
    default:
      return 'Mix in about 150 minutes of moderate activity across the week, like brisk walks, cycling or easy runs.'
  }
}
