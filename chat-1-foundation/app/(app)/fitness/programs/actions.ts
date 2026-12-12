'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { programDaySchema, programDetailsSchema, targetExercisesSchema } from '@/lib/fitness/program'
import { createClient } from '@/lib/supabase/server'

/** `undefined` means it worked; otherwise a calm message to show next to the form. */
export type ActionResult = { error: string } | undefined

const idSchema = z.uuid()
const SAVE_FAILED = "That didn't save just now. Your changes are still here, so try again in a moment."

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'A few details need another look.'
}

function refresh(programId?: string) {
  revalidatePath('/fitness')
  revalidatePath('/fitness/programs')
  if (programId) revalidatePath(`/fitness/programs/${programId}`)
}

/* -------------------------------------------------------------- programs */

export async function createProgram(input: unknown): Promise<ActionResult> {
  const parsed = programDetailsSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  const { supabase, user } = await requireUser()

  // The first program becomes the active one; later ones wait until chosen.
  const { count } = await supabase
    .from('workout_programs')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true)

  const { data, error } = await supabase
    .from('workout_programs')
    .insert({ ...parsed.data, user_id: user.id, is_active: (count ?? 0) === 0 })
    .select('id')
    .single()

  if (error || !data) {
    console.error('[programs] create failed:', error?.message)
    return { error: SAVE_FAILED }
  }

  refresh()
  redirect(`/fitness/programs/${data.id}`)
}

export async function updateProgram(programId: string, input: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(programId)
  const parsed = programDetailsSchema.safeParse(input)
  if (!id.success) return { error: SAVE_FAILED }
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  const { supabase } = await requireUser()
  const { error } = await supabase.from('workout_programs').update(parsed.data).eq('id', id.data)
  if (error) {
    console.error('[programs] update failed:', error.message)
    return { error: SAVE_FAILED }
  }

  refresh(id.data)
}

export async function setActiveProgram(programId: string): Promise<ActionResult> {
  const id = idSchema.safeParse(programId)
  if (!id.success) return { error: SAVE_FAILED }

  const { supabase } = await requireUser()
  const { error } = await supabase.rpc('set_active_program', { p_program_id: id.data })
  if (error) {
    console.error('[programs] activate failed:', error.message)
    return { error: SAVE_FAILED }
  }

  refresh(id.data)
}

export async function deleteProgram(programId: string): Promise<ActionResult> {
  const id = idSchema.safeParse(programId)
  if (!id.success) return { error: SAVE_FAILED }

  const { supabase } = await requireUser()
  // Days cascade. Past sessions keep their history (program_workout_id set null).
  const { error } = await supabase.from('workout_programs').delete().eq('id', id.data)
  if (error) {
    console.error('[programs] delete failed:', error.message)
    return { error: SAVE_FAILED }
  }

  refresh()
  redirect('/fitness/programs')
}

/* ------------------------------------------------------------------ days */

export async function addDay(programId: string, input: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(programId)
  const parsed = programDaySchema.safeParse(input)
  if (!id.success) return { error: SAVE_FAILED }
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  const { supabase } = await requireUser()
  const { error } = await supabase
    .from('program_workouts')
    .insert({ program_id: id.data, ...parsed.data, target_exercises: [] })

  if (error) {
    if (error.code === '23505') return { error: 'That weekday already has a workout in this program.' }
    console.error('[programs] add day failed:', error.message)
    return { error: SAVE_FAILED }
  }

  refresh(id.data)
}

export async function updateDay(
  programId: string,
  dayId: string,
  input: { details: unknown; targets: unknown },
): Promise<ActionResult> {
  const pid = idSchema.safeParse(programId)
  const did = idSchema.safeParse(dayId)
  const details = programDaySchema.safeParse(input.details)
  const targets = targetExercisesSchema.safeParse(input.targets)
  if (!pid.success || !did.success) return { error: SAVE_FAILED }
  if (!details.success) return { error: firstIssue(details.error) }
  if (!targets.success) return { error: firstIssue(targets.error) }

  const { supabase } = await requireUser()

  // Only exercises this user can see (global or their own) may be referenced.
  const ids = Array.from(new Set(targets.data.map((t) => t.exercise_id)))
  if (ids.length > 0) {
    const { count, error } = await supabase
      .from('exercises')
      .select('id', { count: 'exact', head: true })
      .in('id', ids)
    if (error || count !== ids.length)
      return { error: 'One of those exercises is no longer in your library.' }
  }

  const { error } = await supabase
    .from('program_workouts')
    .update({ ...details.data, target_exercises: targets.data })
    .eq('id', did.data)
    .eq('program_id', pid.data)

  if (error) {
    if (error.code === '23505') return { error: 'That weekday already has a workout in this program.' }
    console.error('[programs] save day failed:', error.message)
    return { error: SAVE_FAILED }
  }

  refresh(pid.data)
}

export async function deleteDay(programId: string, dayId: string): Promise<ActionResult> {
  const pid = idSchema.safeParse(programId)
  const did = idSchema.safeParse(dayId)
  if (!pid.success || !did.success) return { error: SAVE_FAILED }

  const { supabase } = await requireUser()
  const { error } = await supabase
    .from('program_workouts')
    .delete()
    .eq('id', did.data)
    .eq('program_id', pid.data)
  if (error) {
    console.error('[programs] delete day failed:', error.message)
    return { error: SAVE_FAILED }
  }

  refresh(pid.data)
}
