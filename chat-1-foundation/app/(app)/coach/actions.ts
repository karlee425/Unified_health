'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { parseChangeBlock } from '@/lib/coach/paste'
import { getExercises } from '@/lib/data/exercises'
import { getProgram, getPrograms } from '@/lib/data/programs'
import { getTrainerPreferences } from '@/lib/data/trainer'
import { applyChanges, changesSchema, type Change, type DayTime } from '@/lib/trainer/edits'
import { createClient } from '@/lib/supabase/server'

export interface Proposal {
  programId: string
  changes: Change[]
  lines: string[]
  times: DayTime[]
}

export type CheckResult = { proposal: Proposal } | { error: string }
export type ApplyResult = { ok: true } | { error: string }

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return supabase
}

/** The active program and run schedule as the change checker sees them. */
async function currentPlan() {
  const [programs, prefs, library] = await Promise.all([getPrograms(), getTrainerPreferences(), getExercises()])
  const activeId = programs.find((p) => p.is_active)?.id
  const program = activeId ? await getProgram(activeId) : null
  const state = { days: program?.days ?? [], runs: prefs ? prefs.runs : null }
  return { program, state, library }
}

/** Reads a pasted reply from Claude and checks its changes. Nothing is saved. */
export async function checkPastedChanges(text: unknown): Promise<CheckResult> {
  if (typeof text !== 'string' || !text.trim()) return { error: 'Paste Claude’s reply first.' }
  await requireUser()
  const parsed = parseChangeBlock(text)
  if ('error' in parsed) return parsed

  const { program, state, library } = await currentPlan()
  if (!program) return { error: 'You need a current program first. Let the trainer build one, then try again.' }
  const result = applyChanges(state, parsed.changes, library)
  if (!result.ok) return { error: `${result.error} Paste this message back to Claude so it can fix the change.` }
  return { proposal: { programId: program.id, changes: parsed.changes, lines: result.lines, times: result.times } }
}

/** Applies approved changes, checked again against the plan as it is now, in one transaction. */
export async function applyPastedChanges(programId: string, changes: unknown): Promise<ApplyResult> {
  const id = z.uuid().safeParse(programId)
  const list = changesSchema.safeParse(changes)
  if (!id.success || !list.success) return { error: "Those changes couldn't be read. Paste Claude’s reply again." }

  const supabase = await requireUser()
  const { program, state, library } = await currentPlan()
  if (!program || program.id !== id.data) {
    return { error: 'Your current program changed since you checked these. Paste the reply again.' }
  }
  const result = applyChanges(state, list.data, library)
  if (!result.ok) return { error: `${result.error} Nothing was changed.` }

  const { error } = await supabase.rpc('apply_trainer_changes', {
    p_program_id: program.id,
    p_days: result.days
      .filter((d) => result.changedDayIds.includes(d.id))
      .map((d) => ({ id: d.id, day_index: d.day_index, name: d.name, target_exercises: d.targets })),
    p_runs: result.runsChanged ? result.runs : null,
  })
  if (error) {
    console.error('[coach] apply failed:', error.message)
    return { error: "Those changes didn't save just now. Nothing was changed, so try again in a moment." }
  }

  revalidatePath('/fitness')
  revalidatePath('/fitness/trainer')
  revalidatePath('/fitness/runs')
  revalidatePath('/coach')
  revalidatePath(`/fitness/programs/${program.id}`)
  return { ok: true }
}
