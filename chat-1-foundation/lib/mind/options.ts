export const MOODS = [
  { value: 'low', label: 'Low' },
  { value: 'flat', label: 'Flat' },
  { value: 'ok', label: 'OK' },
  { value: 'good', label: 'Good' },
] as const
export type Mood = (typeof MOODS)[number]['value']
