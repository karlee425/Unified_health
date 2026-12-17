export const shortDate = (d: string) =>
  new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

export const fmt = (v: number | null, digits = 0) => (v === null ? 'no data' : v.toFixed(digits))

export const METRICS = ['readiness', 'recovery', 'sleep', 'strain'] as const
export type Metric = (typeof METRICS)[number]

const GREEN = [40, 224, 123] as const
const AMBER = [255, 184, 64] as const
const RED = [255, 92, 92] as const

export const scoreColor = (margin: number | null) => (margin === null || margin >= 0 ? GREEN : margin >= -10 ? AMBER : RED)
