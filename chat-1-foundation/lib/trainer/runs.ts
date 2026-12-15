import { KM_PER_MILE, type PlannedRunKind } from '@/lib/fitness/runs'
import type { UnitPreference } from '@/lib/onboarding/options'
import type { PlannedRun } from './options'

/**
 * What each planned run should look like. Pure, so it can be tested. Effort
 * uses the 1 to 10 scale the run logger already asks for (RPE).
 */

export interface RunPrescription {
  title: string
  /** One line for the week view, like "40 min · 20 min comfortably hard". */
  summary: string
  minutes: number
  effort: string
  steps: string[]
}

const BASE: Record<PlannedRunKind, RunPrescription> = {
  easy: {
    title: 'Easy run',
    summary: '30 to 40 min, conversational',
    minutes: 35,
    effort: 'Effort 3 to 4 out of 10: you could talk in full sentences.',
    steps: ['Run the whole way at an easy, chatty pace.', 'Walk breaks are fine. Easy means easy.'],
  },
  moderate: {
    title: 'Moderate run',
    summary: '35 to 45 min, steady',
    minutes: 40,
    effort: 'Effort 5 to 6 out of 10: steady, talking in short sentences.',
    steps: [
      '10 min easy to warm up.',
      '20 to 30 min steady: a bit quicker than easy, but well short of a race.',
      '5 min easy to finish.',
    ],
  },
  tempo: {
    title: 'Tempo run',
    summary: '40 min · 20 min comfortably hard',
    minutes: 40,
    effort: 'Effort 7 out of 10 in the middle: comfortably hard, a few words at a time.',
    steps: [
      '10 min easy, then 3 or 4 short pick-ups of 20 seconds.',
      '20 min at tempo: about the pace you could hold for an hour in a race.',
      '10 min easy to cool down.',
    ],
  },
  long: {
    title: 'Long run',
    summary: '60 to 90 min, easy',
    minutes: 75,
    effort: 'Effort 3 to 4 out of 10: slow enough to chat the whole way.',
    steps: [
      'Keep the whole run easy. The point is time on your feet.',
      'Take water, and fuel if you go past about 75 minutes.',
    ],
  },
}

export interface RecentRun {
  performed_on: string
  kind: string
  distance_km: number
  duration_sec: number
}

const round = (n: number, step: number) => Math.round(n / step) * step

/**
 * The long run grows by about 10% a week, capped at about a mile, from the
 * last long run in the past three weeks. Older than that, it repeats the last
 * distance rather than jumping.
 */
export function nextLongRun(recent: RecentRun[], today: string, unit: UnitPreference): string | null {
  const last = recent
    .filter((r) => r.kind === 'long')
    .sort((a, b) => b.performed_on.localeCompare(a.performed_on))[0]
  if (!last) return null
  const days = (Date.parse(today) - Date.parse(last.performed_on)) / 86_400_000
  if (!Number.isFinite(days) || days < 0) return null
  const grow = days <= 21
  const nextKm = grow ? Math.min(last.distance_km * 1.1, last.distance_km + KM_PER_MILE) : last.distance_km
  const label = unit === 'imperial' ? 'mi' : 'km'
  const lastShown = unit === 'imperial' ? last.distance_km / KM_PER_MILE : last.distance_km
  const nextShown = unit === 'imperial' ? nextKm / KM_PER_MILE : nextKm
  const nextRounded = Math.max(round(nextShown, 0.5), round(lastShown, 0.5))
  return grow
    ? `Last long run ${lastShown.toFixed(1)} ${label}. Aim for about ${nextRounded.toFixed(1)} ${label}, still easy.`
    : `It has been a while since your last long run (${lastShown.toFixed(1)} ${label}). Repeat that distance before adding more.`
}

export function runPrescription(kind: PlannedRunKind): RunPrescription {
  return BASE[kind]
}

/**
 * A short note on the week's running. Most running should be easy (about
 * 80%); with a tempo and a moderate run in the same week, the long run is
 * the one to keep gentle.
 */
export function runWeekNote(runs: PlannedRun[]): string | null {
  if (runs.length === 0) return null
  const harder = runs.filter((r) => r.kind === 'tempo' || r.kind === 'moderate').length
  const minutes = runs.reduce((sum, r) => sum + BASE[r.kind].minutes, 0)
  const base = `${runs.length} ${runs.length === 1 ? 'run' : 'runs'}, about ${minutes} minutes a week.`
  if (harder >= 2 && runs.length <= 3)
    return `${base} Two of them have harder stretches, so keep the long run and any easy runs truly easy, and put leg days where they don't tire you before the key runs.`
  if (harder === runs.length && runs.length > 0)
    return `${base} All of them are moderate or harder. Most running should be easy, so think about making one of them easy.`
  return `${base} Keep most of it easy, so the harder runs count.`
}
