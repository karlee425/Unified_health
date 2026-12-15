import { z } from 'zod'
import type { UnitPreference } from '@/lib/onboarding/options'

export const KM_PER_MILE = 1.609344

export const RUN_KINDS = ['easy', 'moderate', 'tempo', 'long', 'other'] as const
export type RunKind = (typeof RUN_KINDS)[number]
export const RUN_KIND_LABELS: Record<RunKind, string> = {
  easy: 'Easy',
  moderate: 'Moderate',
  tempo: 'Tempo',
  long: 'Long',
  other: 'Other',
}

/** Runs the trainer can schedule (every logged kind except "other"). */
export const PLANNED_RUN_KINDS = ['easy', 'moderate', 'tempo', 'long'] as const
export type PlannedRunKind = (typeof PLANNED_RUN_KINDS)[number]

export const distanceUnit = (unit: UnitPreference) => (unit === 'imperial' ? 'mi' : 'km')

export function toKm(distance: number, unit: UnitPreference) {
  return Math.round((unit === 'imperial' ? distance * KM_PER_MILE : distance) * 100) / 100
}

export function fromKm(km: number, unit: UnitPreference) {
  return Math.round((unit === 'imperial' ? km / KM_PER_MILE : km) * 100) / 100
}

/** "45", "45:30", "1:05:30" (minutes, m:ss, h:mm:ss) to seconds; null if unreadable. */
export function parseDuration(text: string): number | null {
  const parts = text.trim().split(':')
  if (parts.length === 0 || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null
  const nums = parts.map(Number)
  if (nums.length > 1 && nums.slice(1).some((n) => n >= 60)) return null
  const [h, m, s] = nums.length === 3 ? nums : nums.length === 2 ? [0, nums[0], nums[1]] : [0, nums[0], 0]
  const total = h * 3600 + m * 60 + s
  return total > 0 ? total : null
}

export function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** Pace per mile or km, as m:ss. */
export function formatPace(durationSec: number, distanceKm: number, unit: UnitPreference): string {
  const distance = unit === 'imperial' ? distanceKm / KM_PER_MILE : distanceKm
  if (distance <= 0) return '–'
  const perUnit = Math.round(durationSec / distance)
  return `${Math.floor(perUnit / 60)}:${String(perUnit % 60).padStart(2, '0')} /${distanceUnit(unit)}`
}

export const runSchema = z.object({
  performed_on: z.iso.date('Pick a date.'),
  kind: z.enum(RUN_KINDS),
  distance_km: z.number().positive('Add the distance.').max(500),
  duration_sec: z.int().positive('Add the time, like 45:30.').max(86400),
  avg_hr: z.int().min(30).max(250).nullable(),
  rpe: z.number().min(1).max(10).nullable(),
  notes: z
    .string()
    .trim()
    .max(2000)
    .transform((v) => (v === '' ? null : v)),
})
