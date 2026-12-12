/** Shared validation constants. No heavy imports so the client bundle stays small. */
export const MIN_AGE = 18
export const MAX_AGE = 100
export const HEIGHT_CM_RANGE = { min: 90, max: 250 } as const
export const WEIGHT_KG_RANGE = { min: 30, max: 400 } as const

/** Age in whole years for a `YYYY-MM-DD` string, or null if it isn't a real calendar date. */
export function ageFromDob(dob: string, now: Date = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  const date = new Date(Date.UTC(year, month - 1, day))
  const isRealDate =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  if (!isRealDate) return null

  let age = now.getUTCFullYear() - year
  const nowMonth = now.getUTCMonth() + 1
  const hadBirthdayThisYear = nowMonth > month || (nowMonth === month && now.getUTCDate() >= day)
  if (!hadBirthdayThisYear) age -= 1
  return age
}
