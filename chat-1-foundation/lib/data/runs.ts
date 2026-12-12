import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { RunKind } from '@/lib/fitness/runs'

export interface Run {
  id: string
  performed_on: string
  kind: RunKind
  distance_km: number
  duration_sec: number
  avg_hr: number | null
  rpe: number | null
  notes: string | null
}

export const getRecentRuns = cache(async (limit = 20): Promise<Run[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('cardio_sessions')
    .select('id, performed_on, kind, distance_km, duration_sec, avg_hr, rpe, notes')
    .order('performed_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) {
    console.error('[runs] load failed:', error.message)
    return []
  }
  return (data ?? []).map((r) => ({
    ...r,
    kind: r.kind as RunKind,
    distance_km: Number(r.distance_km),
    rpe: r.rpe === null ? null : Number(r.rpe),
  }))
})
