import type { Exercise } from '@/lib/fitness/types'
import type { ProgressionReason } from '@/lib/fitness/progression'
import type { PlanEntry, SetType } from '@/lib/fitness/session'

/** Everything the logger shows for one exercise, with loads already in the display unit. */
export interface LoggerItem {
  entry: PlanEntry
  exercise: Exercise | null
  /** Smallest load jump for this exercise in the display unit. */
  step: number
  lastTime: { date: string; sets: Array<{ load: number | null; reps: number; rir: number | null }> } | null
  suggestion: { reason: ProgressionReason; sets: Array<{ load: number | null; reps: number }> }
  /** Sets already saved in this session. */
  saved: Array<{ id: string; set_type: SetType; load: number | null; reps: number; rir: number | null }>
}
