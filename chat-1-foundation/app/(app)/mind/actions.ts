'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { APP_TIME_ZONE } from '@/lib/constants'
import { todayIn } from '@/lib/nutrition/logging'
import { createClient } from '@/lib/supabase/server'

export type MindResult = { error: string } | undefined

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

export async function saveMood(input: unknown): Promise<MindResult> {
  const mood = z.enum(['low', 'flat', 'ok', 'good']).safeParse(input)
  if (!mood.success) return { error: 'Pick one of the four.' }
  const { supabase, user } = await requireUser()
  const { error } = await supabase
    .from('mind_checkins')
    .upsert({ user_id: user.id, date: todayIn(APP_TIME_ZONE), mood: mood.data })
  if (error) return { error: "That didn't save just now. Please try again." }
  revalidatePath('/mind')
}

export async function saveJournal(input: unknown): Promise<MindResult> {
  const entry = z.string().trim().min(1, 'Write something first.').max(5000, 'Keep it under 5,000 characters.').safeParse(input)
  if (!entry.success) return { error: entry.error.issues[0]?.message ?? 'Check the entry.' }
  const { supabase, user } = await requireUser()
  const { error } = await supabase.from('mind_journal').insert({ user_id: user.id, entry: entry.data })
  if (error) return { error: "That didn't save just now. Your words are still here, so try again." }
  revalidatePath('/mind')
}

export async function deleteJournal(id: string): Promise<MindResult> {
  const parsed = z.uuid().safeParse(id)
  if (!parsed.success) return
  const { supabase } = await requireUser()
  const { error } = await supabase.from('mind_journal').delete().eq('id', parsed.data)
  if (error) return { error: "That didn't delete just now. Please try again." }
  revalidatePath('/mind')
}
