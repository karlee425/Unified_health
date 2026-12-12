'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { runSchema } from '@/lib/fitness/runs'
import { createClient } from '@/lib/supabase/server'

export type ActionResult = { error: string } | undefined

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

export async function addRun(input: unknown): Promise<ActionResult> {
  const parsed = runSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'A detail needs another look.' }

  const { supabase, user } = await requireUser()
  const { error } = await supabase.from('cardio_sessions').insert({ ...parsed.data, user_id: user.id })
  if (error) {
    console.error('[runs] save failed:', error.message)
    return { error: "That run didn't save just now. Your entry is still here, so try again." }
  }
  revalidatePath('/fitness/runs')
}

export async function deleteRun(runId: string): Promise<ActionResult> {
  const id = z.uuid().safeParse(runId)
  if (!id.success) return
  const { supabase } = await requireUser()
  const { error } = await supabase.from('cardio_sessions').delete().eq('id', id.data)
  if (error) {
    console.error('[runs] delete failed:', error.message)
    return { error: "That run didn't delete just now. Please try again." }
  }
  revalidatePath('/fitness/runs')
}
