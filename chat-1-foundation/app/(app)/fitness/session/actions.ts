'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { LoggerItem } from '@/components/fitness/session/types'
import { getExercises } from '@/lib/data/exercises'
import { getCurrentProfile } from '@/lib/data/session'
import { getLastTimes } from '@/lib/data/workouts'
import { buildLoggerItem } from '@/lib/fitness/logger'
import { parseTargets } from '@/lib/fitness/program'
import { finishSchema, planEntrySchema, planSchema, setLogSchema } from '@/lib/fitness/session'
import { preferHistory, swapCandidates } from '@/lib/fitness/swap'
import { createClient } from '@/lib/supabase/server'

export type ActionResult = { error: string } | undefined

const idSchema = z.uuid()
const TRY_AGAIN = "That didn't save just now. It's kept on this phone and will retry."

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

async function openSessionId(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase
    .from('workout_sessions')
    .select('id')
    .is('completed_at', null)
    .limit(1)
    .maybeSingle()
  return data?.id ?? null
}

/** Starts today's workout, or resumes the one already open. */
export async function startSession(programWorkoutId: string | null): Promise<ActionResult> {
  const { supabase, user } = await requireUser()

  const existing = await openSessionId(supabase)
  if (existing) redirect(`/fitness/session/${existing}`)

  let workoutName = 'Workout'
  let plan: unknown[] = []
  if (programWorkoutId) {
    const id = idSchema.safeParse(programWorkoutId)
    if (!id.success) return { error: "That workout couldn't be found." }
    const { data: day } = await supabase
      .from('program_workouts')
      .select('id, name, target_exercises')
      .eq('id', id.data)
      .maybeSingle()
    if (!day) return { error: "That workout couldn't be found." }
    workoutName = day.name
    plan = parseTargets(day.target_exercises).map((t) => ({ ...t, original_exercise_id: null }))
  }

  const { data, error } = await supabase
    .from('workout_sessions')
    .insert({
      user_id: user.id,
      program_workout_id: programWorkoutId,
      workout_name: workoutName,
      planned_exercises: plan,
    })
    .select('id')
    .single()

  if (error || !data) {
    // Another tab may have started one a moment ago.
    const raced = await openSessionId(supabase)
    if (raced) redirect(`/fitness/session/${raced}`)
    console.error('[session] start failed:', error?.message)
    return { error: "The workout didn't start just now. Please try again." }
  }

  revalidatePath('/fitness')
  redirect(`/fitness/session/${data.id}`)
}

/** Idempotent: the phone generates each set's id, so a retry never duplicates. */
export async function saveSet(input: unknown): Promise<ActionResult> {
  const parsed = setLogSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'That set needs another look.' }

  const { supabase, user } = await requireUser()
  const { error } = await supabase
    .from('exercise_logs')
    .upsert({ ...parsed.data, user_id: user.id, is_substituted: parsed.data.original_exercise_id !== null })

  if (error) {
    console.error('[session] save set failed:', error.message)
    return { error: TRY_AGAIN }
  }
}

export async function deleteSet(setId: string): Promise<ActionResult> {
  const id = idSchema.safeParse(setId)
  if (!id.success) return
  const { supabase } = await requireUser()
  const { error } = await supabase.from('exercise_logs').delete().eq('id', id.data)
  if (error) {
    console.error('[session] delete set failed:', error.message)
    return { error: "That set didn't delete just now. Please try again." }
  }
}

export async function updatePlan(sessionId: string, plan: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(sessionId)
  const parsed = planSchema.safeParse(plan)
  if (!id.success) return { error: TRY_AGAIN }
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'That change needs another look.' }

  const { supabase } = await requireUser()
  const { error } = await supabase
    .from('workout_sessions')
    .update({ planned_exercises: parsed.data })
    .eq('id', id.data)
    .is('completed_at', null)
  if (error) {
    console.error('[session] plan update failed:', error.message)
    return { error: "That change didn't save just now. Please try again." }
  }
}

export async function finishSession(sessionId: string, input: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(sessionId)
  const parsed = finishSchema.safeParse(input)
  if (!id.success) return { error: TRY_AGAIN }
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'A detail needs another look.' }

  const { supabase } = await requireUser()
  const { error } = await supabase
    .from('workout_sessions')
    .update({ ...parsed.data, completed_at: new Date().toISOString() })
    .eq('id', id.data)
    .is('completed_at', null)
  if (error) {
    console.error('[session] finish failed:', error.message)
    return { error: "The workout didn't close just now. Everything you logged is saved, so try again." }
  }

  revalidatePath('/fitness')
  redirect('/fitness')
}

export async function discardSession(sessionId: string): Promise<ActionResult> {
  const id = idSchema.safeParse(sessionId)
  if (!id.success) return { error: TRY_AGAIN }
  const { supabase } = await requireUser()
  const { error } = await supabase
    .from('workout_sessions')
    .delete()
    .eq('id', id.data)
    .is('completed_at', null)
  if (error) {
    console.error('[session] discard failed:', error.message)
    return { error: "That didn't go through just now. Please try again." }
  }
  revalidatePath('/fitness')
  redirect('/fitness')
}

export type SwapOption = { item: LoggerItem; samePattern: boolean }
export type SwapOptionsResult = { options: SwapOption[] } | { error: string }

const MAX_SWAP_OPTIONS = 8

/**
 * Ranked substitutes for one planned exercise, each already shaped as a logger
 * card (your last numbers and a suggested target) so the swap is instant.
 */
export async function getSwapOptions(entryInput: unknown, inPlan: string[]): Promise<SwapOptionsResult> {
  const entry = planEntrySchema.safeParse(entryInput)
  const exclude = z.array(z.uuid()).max(50).safeParse(inPlan)
  if (!entry.success || !exclude.success) return { error: "Swaps couldn't load just now." }

  const { user } = await requireUser()
  const [profile, library] = await Promise.all([getCurrentProfile(user.id), getExercises()])
  const target = library.find((e) => e.id === entry.data.exercise_id)
  if (!target) return { error: "Swaps couldn't load just now." }

  const unit = profile?.unit_preference ?? 'imperial'
  const candidates = swapCandidates(
    target,
    library,
    profile?.available_equipment ?? [],
    new Set(exclude.data)
  ).slice(0, MAX_SWAP_OPTIONS * 2)
  const history = await getLastTimes(
    candidates.map((c) => c.exercise.id),
    null
  )

  const original = entry.data.original_exercise_id ?? entry.data.exercise_id
  const options = preferHistory(candidates, (id) => id in history)
    .slice(0, MAX_SWAP_OPTIONS)
    .map((c) => ({
      samePattern: c.samePattern,
      item: buildLoggerItem(
        {
          ...entry.data,
          exercise_id: c.exercise.id,
          // Swapping back to the planned exercise clears the substitution.
          original_exercise_id: c.exercise.id === original ? null : original,
        },
        c.exercise,
        unit,
        history[c.exercise.id],
        []
      ),
    }))

  return { options }
}
