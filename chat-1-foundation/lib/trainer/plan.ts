import type { Exercise } from '@/lib/fitness/types'
import type { SplitType, TargetExercise } from '@/lib/fitness/program'
import type { MovementPattern, MuscleGroup } from '@/lib/fitness/vocab'
import type { Equipment, PrimaryGoal } from '@/lib/onboarding/options'
import type { Emphasis, ExperienceLevel, TrainerInput } from './options'

/**
 * The personal trainer's rules engine. Pure functions only: the same answers
 * and exercise library always give the same plan, so it can be tested.
 *
 * The rules follow the research summarised in TRAINING_EVIDENCE below: each
 * muscle about twice a week, roughly 10 to 20 hard sets per muscle per week
 * depending on experience, most sets 1 to 3 reps short of failure, heavier
 * reps on the big lifts for strength, and longer rests on compound lifts.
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
}

type DayKind = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'legs' | 'glutes' | 'arms'

interface DayTemplate {
  name: string
  kind: DayKind
  slots: Slot[]
}

const C = (patterns: MovementPattern[], prefer?: MuscleGroup): Slot => ({ patterns, role: 'compound', prefer })
const A = (patterns: MovementPattern[], prefer?: MuscleGroup): Slot => ({ patterns, role: 'accessory', prefer })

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
    ],
  },
  lowerA: {
    name: 'Lower A',
    kind: 'lower',
    slots: [C(['squat']), C(['hinge']), C(['lunge']), A(['knee_flexion']), A(['calf_raise']), A(CORE)],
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
  rir: number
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

/** Reps, effort and rest for a slot. New lifters stay a rep further from failure while they learn. */
export function prescribe(goal: PrimaryGoal, role: Role, experience: ExperienceLevel): Prescription {
  const base = PRESCRIPTIONS[goal][role]
  const rir = experience === 'beginner' ? Math.min(base.rir + 1, 3) : base.rir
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

const EQUIPMENT_RANK: Record<ExperienceLevel | 'accessory', Equipment[]> = {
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
  experience: ExperienceLevel
): Exercise | null {
  const rank = EQUIPMENT_RANK[slot.role === 'compound' ? experience : 'accessory']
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
const MIN_EXERCISES_PER_DAY = 3

export function estimateMinutes(targets: Pick<TargetExercise, 'target_sets' | 'rest_sec'>[]): number {
  const seconds = targets.reduce(
    (sum, t) => sum + SECONDS_PER_EXERCISE_SETUP + t.target_sets * (SECONDS_PER_SET_WORK + t.rest_sec),
    0
  )
  return Math.round(WARM_UP_MINUTES + seconds / 60)
}

interface Planned {
  exercise: Exercise
  role: Role
  emphasised?: boolean
  target: TargetExercise
}

/** Trims accessory sets, then compound sets, then the last accessories until the day fits. */
export function fitToTime(planned: Planned[], minutes: number): Planned[] {
  const list = planned.map((p) => ({ ...p, target: { ...p.target } }))
  const fits = () => estimateMinutes(list.map((p) => p.target)) <= minutes

  const trim = (role: Role, floor: number) => {
    for (let i = list.length - 1; i >= 0 && !fits(); i--) {
      if (list[i].role === role && list[i].target.target_sets > floor) list[i].target.target_sets -= 1
    }
  }

  const dropLastAccessory = (keep: number) => {
    // Emphasis work is what the person asked for, so it goes last.
    const plain = list.findLastIndex((p) => p.role === 'accessory' && !p.emphasised)
    const last = plain >= 0 ? plain : list.findLastIndex((p) => p.role === 'accessory')
    if (last < 0 || list.length <= keep) return false
    list.splice(last, 1)
    return true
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
  return list.map((p, i) => ({ ...p, target: { ...p.target, order: i } }))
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
  const { split, templates } = chooseSplit(input.training_days.length, input.emphasis)
  const usedThisWeek = new Map<string, number>()
  const unfilled: string[] = []

  const days = templates.map((key, i): PlannedDay => {
    const template = applyEmphasis(TEMPLATES[key], input.emphasis)
    const usedToday = new Set<string>()
    const planned: Planned[] = []

    for (const slot of template.slots) {
      const exercise = pickExercise(slot, pool, usedToday, usedThisWeek, input.experience)
      if (!exercise) {
        unfilled.push(`${template.name}: ${slot.patterns[0].replace(/_/g, ' ')}`)
        continue
      }
      usedToday.add(exercise.id)
      usedThisWeek.set(exercise.id, (usedThisWeek.get(exercise.id) ?? 0) + 1)

      const rx = prescribe(input.goal, slot.role, input.experience)
      // The day's first lift is its main lift and gets an extra set (not for maintenance).
      const isMainLift = planned.length === 0 && slot.role === 'compound' && input.goal !== 'maintenance'
      const extra = (slot.emphasised ? 1 : 0) + (isMainLift ? 1 : 0)
      const sets = Math.min(baseSets(input.goal, slot.role, input.experience) + extra, 5)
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

    const fitted = fitToTime(planned, input.session_minutes)
    const targets = fitted.map((p) => p.target)
    return {
      day_index: input.training_days[i],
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
