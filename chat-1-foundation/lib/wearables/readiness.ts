/** Readiness is a model built on WHOOP's measurements, not a WHOOP score. */

export interface Day {
  date: string // wake date, YYYY-MM-DD
  recovery: number | null
  hrv: number | null
  restingHr: number | null
  asleepHours: number | null
  needHours: number | null
  strain: number | null
  /** False while WHOOP's cycle is still running, so strain is partial. */
  strainFinal: boolean
}

export interface Settings {
  wRecovery: number
  wSleep: number
  wStrain: number
  pushLine: number
  strainPenalty: number
  recentDays: number
  usualDays: number
}

export const DEFAULT_SETTINGS: Settings = {
  wRecovery: 50,
  wSleep: 30,
  wStrain: 20,
  pushLine: 70,
  strainPenalty: 200,
  recentDays: 7,
  usualDays: 28,
}

export interface Readiness {
  score: number
  recovery: number
  sleep: number
  strain: number
  strainRatio: number
}

export const mean = (values: (number | null)[]): number | null => {
  const v = values.filter((x): x is number => x !== null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

const clamp = (v: number) => Math.max(0, Math.min(100, v))

/** `days` must be oldest first. Returns null when an input is missing. */
export function readinessAt(days: Day[], index: number, s: Settings): Readiness | null {
  const d = days[index]
  if (!d || d.recovery === null || d.asleepHours === null || !d.needHours) return null

  const strains = days
    .slice(0, index)
    .filter((x) => x.strainFinal && x.strain !== null)
    .map((x) => x.strain)
  if (strains.length < 7) return null

  const recent = mean(strains.slice(-Math.max(1, s.recentDays)))
  const usual = mean(strains.slice(-Math.max(1, s.usualDays)))
  const totalWeight = s.wRecovery + s.wSleep + s.wStrain
  if (recent === null || !usual || totalWeight <= 0) return null

  const strainRatio = recent / usual
  const sleep = clamp((d.asleepHours / d.needHours) * 100)
  const strain = clamp(100 - s.strainPenalty * Math.max(0, strainRatio - 1))
  const score = (s.wRecovery * d.recovery + s.wSleep * sleep + s.wStrain * strain) / totalWeight

  return { score: Math.round(score), recovery: d.recovery, sleep, strain, strainRatio }
}
