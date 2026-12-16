/** Strength goal progress, using the Epley estimated one-rep max. */

export interface LiftSet {
  date: string
  weightLb: number
  reps: number
  rir: number | null
}

export interface Goal {
  label: string
  startWeightLb: number
  startReps: number
  goalLowLb: number
  goalHighLb: number
  repMin: number
  repMax: number
  stepLb: number
}

export const e1rm = (weight: number, reps: number) => weight * (1 + reps / 30)

export function goalStatus(goal: Goal, sets: LiftSet[]) {
  const latest = sets.reduce<string | null>((d, s) => (d === null || s.date > d ? s.date : d), null)
  const top = sets
    .filter((s) => s.date === latest)
    .sort((a, b) => e1rm(b.weightLb, b.reps) - e1rm(a.weightLb, a.reps))[0]

  const weight = top?.weightLb ?? goal.startWeightLb
  const reps = top?.reps ?? goal.startReps
  const start = e1rm(goal.startWeightLb, goal.startReps)
  const target = e1rm(goal.goalLowLb, goal.repMin)
  const progress = target > start ? Math.max(0, Math.min(1, (e1rm(weight, reps) - start) / (target - start))) : 0

  let next: string
  if (reps < goal.repMin) next = 'Ease the weight until you are back in the rep range'
  else if (reps >= goal.repMax) next = `Add weight: try ${Math.round(weight + goal.stepLb)} lb`
  else if (top?.rir != null && top.rir > 3) next = 'Push closer to failure next time'
  else if (top?.rir != null && top.rir < 1) next = 'Hold this weight and reps'
  else next = 'Add a rep'

  return { weight, reps, date: top?.date ?? null, progress, next }
}
