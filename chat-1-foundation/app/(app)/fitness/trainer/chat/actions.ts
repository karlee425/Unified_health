'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { askTrainerModel, type ChatTurn, type TrainerContext } from '@/lib/ai/trainer-chat'
import { getExercises } from '@/lib/data/exercises'
import { getProgram, getPrograms } from '@/lib/data/programs'
import { getCurrentProfile } from '@/lib/data/session'
import { getTrainerPreferences } from '@/lib/data/trainer'
import type { Exercise } from '@/lib/fitness/types'
import { applyChanges, changesSchema, type Change, type DayTime } from '@/lib/trainer/edits'
import { createClient } from '@/lib/supabase/server'

export interface Proposal {
  programId: string
  changes: Change[]
  lines: string[]
  times: DayTime[]
}

export type AskResult = { reply: string; proposal: Proposal | null; note?: string } | { error: string }
export type ApplyResult = { error: string } | { ok: true }

const historySchema = z
  .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(4000) }))
  .min(1)
  .max(40)

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

/** The active program, preferences and library: what the chat may look at and change. */
async function loadContext(userId: string) {
  const [programs, prefs, profile, library] = await Promise.all([
    getPrograms(),
    getTrainerPreferences(),
    getCurrentProfile(userId),
    getExercises(),
  ])
  const activeId = programs.find((p) => p.is_active)?.id
  const program = activeId ? await getProgram(activeId) : null
  const ctx: TrainerContext = {
    goal: program?.goal ?? profile?.primary_goal ?? null,
    experience: prefs?.experience ?? null,
    sessionMinutes: prefs?.session_minutes ?? null,
    equipment: profile?.available_equipment ?? [],
    days: program?.days ?? [],
    runs: prefs?.runs ?? [],
    hasPreferences: Boolean(prefs),
  }
  return { program, prefs, ctx, library }
}

function stateOf(ctx: TrainerContext, hasPreferences: boolean) {
  return { days: ctx.days, runs: hasPreferences ? ctx.runs : null }
}

/** Sends the conversation to the trainer. A proposal comes back already checked, but nothing is saved. */
export async function askTrainer(history: ChatTurn[]): Promise<AskResult> {
  const parsed = historySchema.safeParse(history)
  if (!parsed.success) return { error: 'That message was too long. Try a shorter one.' }

  const { user } = await requireUser()
  const { program, prefs, ctx, library } = await loadContext(user.id)
  if (!program) return { error: 'You need a current program first. Let the trainer build one, then come back.' }
  if (library.length === 0) return { error: "The exercise library didn't load. Please try again." }

  const answer = await askTrainerModel(parsed.data, ctx, filterLibrary(library, ctx))
  if ('error' in answer) return answer
  if (answer.changes.length === 0) return { reply: answer.reply, proposal: null }

  const checked = applyChanges(stateOf(ctx, Boolean(prefs)), answer.changes, library)
  if (!checked.ok) {
    return {
      reply: answer.reply,
      proposal: null,
      note: `I tried to suggest a change, but it didn't fit your plan: ${checked.error} Try asking another way.`,
    }
  }
  return {
    reply: answer.reply,
    proposal: { programId: program.id, changes: answer.changes, lines: checked.lines, times: checked.times },
  }
}

/** Applies an approved proposal. It is checked again against the plan as it is now. */
export async function applyTrainerProposal(programId: string, changes: unknown): Promise<ApplyResult> {
  const id = z.uuid().safeParse(programId)
  const list = changesSchema.safeParse(changes)
  if (!id.success || !list.success) return { error: "Those changes couldn't be read. Ask the trainer again." }

  const { supabase, user } = await requireUser()
  const { program, prefs, ctx, library } = await loadContext(user.id)
  if (!program || program.id !== id.data) {
    return { error: 'Your current program changed since this was suggested. Ask the trainer again.' }
  }

  const result = applyChanges(stateOf(ctx, Boolean(prefs)), list.data, library)
  if (!result.ok) return { error: `${result.error} Nothing was changed.` }

  const changedDays = result.days
    .filter((d) => result.changedDayIds.includes(d.id))
    .map((d) => ({ id: d.id, day_index: d.day_index, name: d.name, target_exercises: d.targets }))

  const { error } = await supabase.rpc('apply_trainer_changes', {
    p_program_id: program.id,
    p_days: changedDays,
    p_runs: result.runsChanged ? result.runs : null,
  })
  if (error) {
    console.error('[trainer chat] apply failed:', error.message)
    return { error: "Those changes didn't save just now. Nothing was changed, so try again in a moment." }
  }

  revalidatePath('/fitness')
  revalidatePath('/fitness/trainer')
  revalidatePath('/fitness/runs')
  revalidatePath(`/fitness/programs/${program.id}`)
  return { ok: true }
}

/**
 * Exercises the model may suggest: the person's equipment (and bodyweight),
 * plus anything already in the plan so it can refer to it.
 */
function filterLibrary(library: Exercise[], ctx: TrainerContext): Exercise[] {
  const have = new Set([...ctx.equipment, 'bodyweight'])
  const inPlan = new Set(ctx.days.flatMap((d) => d.targets.map((t) => t.exercise_id)))
  const list = library.filter((e) => have.has(e.equipment_required) || inPlan.has(e.id))
  return list.length > 0 ? list : library
}
