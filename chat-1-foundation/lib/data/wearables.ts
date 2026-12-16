import { createClient } from '@/lib/supabase/server'
import type { Goal, LiftSet } from '@/lib/wearables/goals'
import type { Day } from '@/lib/wearables/readiness'

interface Row {
  date: string
  recovery_score: number | null
  hrv_ms: number | null
  resting_hr: number | null
  sleep_duration_min: number | null
  strain_score: number | null
  need: Record<string, number> | null
  cycle_end: string | null
  synced_at: string | null
}

/** The last 120 days of WHOOP data, oldest first. Row level security limits it to the signed-in user. */
export async function getWhoopDays(userId: string): Promise<{ days: Day[]; syncedAt: string | null; failed: boolean }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_biometrics')
    .select(
      'date, recovery_score, hrv_ms, resting_hr, sleep_duration_min, strain_score, need:raw_payload->sleep->score->sleep_needed, cycle_end:raw_payload->cycle->>end, synced_at:raw_payload->>synced_at'
    )
    .eq('user_id', userId)
    .eq('provider', 'whoop')
    .order('date', { ascending: false })
    .limit(120)

  if (error) {
    console.error('[wearables] load failed:', error.message)
    return { days: [], syncedAt: null, failed: true }
  }

  const rows = (data ?? []) as unknown as Row[]
  const num = (v: number | null) => (v === null ? null : Number(v))
  const days = rows
    .map((r) => ({
      date: r.date,
      recovery: num(r.recovery_score),
      hrv: num(r.hrv_ms),
      restingHr: num(r.resting_hr),
      asleepHours: r.sleep_duration_min === null ? null : r.sleep_duration_min / 60,
      needHours: r.need ? Object.values(r.need).reduce((a, b) => a + b, 0) / 3_600_000 : null,
      strain: num(r.strain_score),
      strainFinal: r.cycle_end !== null,
    }))
    .reverse()

  return { days, syncedAt: rows[0]?.synced_at ?? null, failed: false }
}

export type GoalWithSets = Goal & { sets: LiftSet[] }

/** The user's strength goals with the sets logged for each lift since the goal began. */
export async function getLiftGoals(userId: string): Promise<GoalWithSets[]> {
  const supabase = await createClient()
  const { data: goals, error } = await supabase.from('lift_goals').select('*').eq('user_id', userId).order('position')
  if (error) console.error('[wearables] goals failed:', error.message)
  if (!goals?.length) return []

  return Promise.all(
    goals.map(async (g) => {
      const { data, error: logError } = await supabase
        .from('exercise_logs')
        .select('weight_kg, reps, rir, set_type, logged_at, exercises!inner(slug), workout_sessions!inner(user_id)')
        .eq('workout_sessions.user_id', userId)
        .in('exercises.slug', g.exercise_slugs)
        .gte('logged_at', g.start_date)
        .order('logged_at', { ascending: false })
        .limit(60)
      if (logError) console.error('[wearables] lift logs failed:', logError.message)

      const sets: LiftSet[] = (data ?? [])
        .filter((l) => l.weight_kg !== null && l.reps !== null && l.set_type !== 'warmup')
        .map((l) => ({
          date: new Date(l.logged_at).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }),
          weightLb: Math.round((Number(l.weight_kg) / 0.45359237) * 10) / 10,
          reps: l.reps as number,
          rir: l.rir === null ? null : Number(l.rir),
        }))

      return {
        label: g.label,
        startWeightLb: Number(g.start_weight_lb),
        startReps: g.start_reps,
        goalLowLb: Number(g.goal_low_lb),
        goalHighLb: Number(g.goal_high_lb),
        repMin: g.rep_min,
        repMax: g.rep_max,
        stepLb: Number(g.step_lb),
        sets,
      }
    })
  )
}
