'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { customExerciseSchema, customSlug } from '@/lib/fitness/custom-exercise'
import { createClient } from '@/lib/supabase/server'

export type CreateExerciseResult = { error: string } | { slug: string }

export async function createCustomExercise(input: unknown): Promise<CreateExerciseResult> {
  const parsed = customExerciseSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'A detail needs another look.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const slug = customSlug(parsed.data.name, randomBytes(4).toString('hex'))
  const { error } = await supabase
    .from('exercises')
    .insert({ ...parsed.data, slug, is_custom: true, created_by: user.id })

  if (error) {
    if (error.code === '23505') return { error: 'You already have an exercise with that name.' }
    console.error('[exercises] create failed:', error.message)
    return { error: "That didn't save just now. Your entry is still here, so try again." }
  }

  revalidatePath('/fitness/exercises')
  revalidatePath('/fitness/programs', 'layout')
  return { slug }
}
