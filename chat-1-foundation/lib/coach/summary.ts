import { WEEKDAYS, type TargetExercise } from '@/lib/fitness/program'
import { formatDuration, formatPace, fromKm, distanceUnit, RUN_KIND_LABELS, type RunKind } from '@/lib/fitness/runs'
import { formatLoad, toDisplay } from '@/lib/fitness/load'
import type { Exercise } from '@/lib/fitness/types'
import type { MacroTotals } from '@/lib/nutrition/logging'
import { GOAL_OPTIONS, type Equipment, type PrimaryGoal, type UnitPreference } from '@/lib/onboarding/options'
import type { PlannedRun } from '@/lib/trainer/options'
import { estimateMinutes } from '@/lib/trainer/plan'
import { kgToLb } from '@/lib/units'

/**
 * "Send to Claude": a plain-text summary of the person's plan and recent
 * training, runs and food, written to paste into their Claude Project. It
 * holds no names, email or other account details. Pure, so it can be tested.
 */

export const SUMMARY_RANGES = [7, 28] as const
export type SummaryRange = (typeof SUMMARY_RANGES)[number]

export interface SummarySession {
  started_at: string
  workout_name: string
  completed_at: string | null
  session_rpe: number | null
  notes: string | null
  sets: Array<{ exercise_id: string; set_type: string; weight_kg: number | null; reps: number; rir: number | null }>
}

export interface SummaryRun {
  performed_on: string
  kind: RunKind
  distance_km: number
  duration_sec: number
  avg_hr: number | null
  rpe: number | null
  notes: string | null
}

export interface SummaryInput {
  /** Today in the app's time zone, YYYY-MM-DD. */
  today: string
  timeZone: string
  days: number
  unit: UnitPreference
  profile: {
    goal: PrimaryGoal | null
    experience: string | null
    sessionMinutes: number | null
    equipment: Equipment[]
    weightKg: number | null
  }
  targets: MacroTotals | null
  plan: { name: string; days: Array<{ day_index: number; name: string; targets: TargetExercise[] }> } | null
  runsPlanned: PlannedRun[]
  sessions: SummarySession[]
  runs: SummaryRun[]
  food: Array<MacroTotals & { date: string }>
  library: Exercise[]
}

const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })

function localDate(timestamp: string, timeZone: string): string {
  return new Date(timestamp).toLocaleDateString('en-CA', { timeZone })
}

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function buildSummary(input: SummaryInput): string {
  const { unit, library } = input
  const byId = new Map(library.map((e) => [e.id, e]))
  const start = addDays(input.today, -(input.days - 1))
  const inRange = (iso: string) => iso >= start && iso <= input.today
  const out: string[] = []

  out.push(`# My Unified Wellness summary: last ${input.days} days (${dayLabel(start)} to ${dayLabel(input.today)})`)
  out.push('')

  // ---------------------------------------------------------------- about me
  const goal = GOAL_OPTIONS.find((g) => g.value === input.profile.goal)?.label
  const weight =
    input.profile.weightKg === null
      ? null
      : unit === 'imperial'
        ? `${Math.round(kgToLb(input.profile.weightKg))} lb`
        : `${Math.round(input.profile.weightKg * 10) / 10} kg`
  out.push('## About me')
  out.push(
    [
      `Goal: ${goal ?? 'not set'}`,
      `experience: ${input.profile.experience ?? 'not set'}`,
      `sessions: ${input.profile.sessionMinutes ? `${input.profile.sessionMinutes} min` : 'not set'}`,
      weight ? `body weight: ${weight}` : null,
    ]
      .filter(Boolean)
      .join(' · ')
  )
  out.push(`Equipment: ${input.profile.equipment.length ? input.profile.equipment.join(', ') : 'bodyweight'}`)
  if (input.targets) {
    const t = input.targets
    out.push(`Daily targets: ${t.calories} kcal · ${t.protein_g} g protein · ${t.carbs_g} g carbs · ${t.fats_g} g fat`)
  }
  out.push('')

  // ---------------------------------------------------------------- the plan
  out.push(`## My current week${input.plan ? `: ${input.plan.name}` : ''}`)
  if (!input.plan && input.runsPlanned.length === 0) out.push('No program yet.')
  for (let i = 0; i < 7; i++) {
    const day = input.plan?.days.find((d) => d.day_index === i)
    const run = input.runsPlanned.find((r) => r.day_index === i)
    const runText = run ? `${RUN_KIND_LABELS[run.kind]} run` : null
    if (!day) {
      out.push(`- ${i} ${WEEKDAYS[i]}: ${runText ?? 'rest'}`)
      continue
    }
    out.push(`- ${i} ${WEEKDAYS[i]}: ${day.name} (~${estimateMinutes(day.targets)} min)${runText ? ` + ${runText}` : ''}`)
    for (const t of day.targets) {
      const ex = byId.get(t.exercise_id)
      const rir = t.rir_target === null ? '' : `, RIR ${t.rir_target}`
      out.push(
        `  - ${t.superset ? `[${t.superset}] ` : ''}${ex?.name ?? 'Exercise'} \`${ex?.slug ?? 'unknown'}\`: ${t.target_sets} × ${t.rep_min}–${t.rep_max}${rir}, rest ${t.rest_sec}s`
      )
    }
  }
  out.push('')

  // ---------------------------------------------------------------- workouts
  const sessions = input.sessions
    .filter((s) => inRange(localDate(s.started_at, input.timeZone)))
    .sort((a, b) => a.started_at.localeCompare(b.started_at))
  out.push(`## Workouts (${sessions.length})`)
  if (sessions.length === 0) out.push('None logged.')
  for (const s of sessions) {
    const date = dayLabel(localDate(s.started_at, input.timeZone))
    const status = s.completed_at ? '' : ' (not finished)'
    out.push(`- ${date}: ${s.workout_name}${status}${s.session_rpe !== null ? ` · session effort ${s.session_rpe}/10` : ''}`)
    const working = s.sets.filter((x) => x.set_type !== 'warmup')
    const order: string[] = []
    for (const x of working) if (!order.includes(x.exercise_id)) order.push(x.exercise_id)
    for (const id of order) {
      const ex = byId.get(id)
      const sets = working.filter((x) => x.exercise_id === id)
      const shown = sets.map((x) => {
        const load =
          x.weight_kg === null || x.weight_kg === 0
            ? ex?.equipment_required === 'bodyweight'
              ? 'BW'
              : formatLoad(0, unit)
            : formatLoad(toDisplay(x.weight_kg, unit, ex?.equipment_required ?? 'barbell'), unit)
        return `${load} × ${x.reps}${x.rir !== null ? ` @${x.rir}` : ''}`
      })
      out.push(`  - ${ex?.name ?? 'Exercise'}: ${shown.join(', ')}`)
    }
    if (s.notes) out.push(`  - Notes: ${s.notes.replace(/\s+/g, ' ').slice(0, 300)}`)
  }
  if (sessions.length > 0) out.push('(Sets are weight × reps @ reps in reserve.)')
  out.push('')

  // -------------------------------------------------------------------- runs
  const runs = input.runs.filter((r) => inRange(r.performed_on)).sort((a, b) => a.performed_on.localeCompare(b.performed_on))
  const totalKm = runs.reduce((n, r) => n + r.distance_km, 0)
  out.push(
    `## Runs (${runs.length}${runs.length ? `, ${fromKm(totalKm, unit)} ${distanceUnit(unit)} total` : ''})`
  )
  if (runs.length === 0) out.push('None logged.')
  for (const r of runs) {
    const extra = [r.avg_hr !== null ? `${r.avg_hr} bpm` : null, r.rpe !== null ? `effort ${r.rpe}/10` : null]
      .filter(Boolean)
      .join(', ')
    out.push(
      `- ${dayLabel(r.performed_on)}: ${RUN_KIND_LABELS[r.kind]} · ${fromKm(r.distance_km, unit)} ${distanceUnit(unit)} in ${formatDuration(r.duration_sec)} (${formatPace(r.duration_sec, r.distance_km, unit)})${extra ? ` · ${extra}` : ''}${r.notes ? ` · ${r.notes.replace(/\s+/g, ' ').slice(0, 200)}` : ''}`
    )
  }
  out.push('')

  // -------------------------------------------------------------- nutrition
  const food = input.food.filter((d) => inRange(d.date)).sort((a, b) => a.date.localeCompare(b.date))
  const logged = food.filter((d) => d.calories > 0)
  out.push(`## Food (${logged.length} of ${food.length} days logged)`)
  if (logged.length === 0) out.push('Nothing logged.')
  else {
    const avg = (k: keyof MacroTotals) => Math.round(logged.reduce((n, d) => n + d[k], 0) / logged.length)
    const t = input.targets
    out.push(
      `Average on logged days: ${avg('calories')} kcal · ${avg('protein_g')} g protein · ${avg('carbs_g')} g carbs · ${avg('fats_g')} g fat` +
        (t ? ` (targets ${t.calories} kcal · ${t.protein_g} g protein)` : '')
    )
    // A daily table is useful for a week; for a month the average says enough.
    if (input.days <= 7) {
      for (const d of logged) {
        out.push(
          `- ${dayLabel(d.date)}: ${Math.round(d.calories)} kcal · ${Math.round(d.protein_g)} P · ${Math.round(d.carbs_g)} C · ${Math.round(d.fats_g)} F`
        )
      }
    }
  }
  out.push('')
  out.push(
    'Days are numbered 0 Monday to 6 Sunday. Names in `backticks` are exercise ids to use in a change block.'
  )
  return out.join('\n')
}
