'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { estimateMeal, type MealEstimate } from '@/lib/ai/meal-estimate'
import { APP_TIME_ZONE } from '@/lib/constants'
import {
  MEAL_SLOTS,
  logEntriesSchema,
  portionsSchema,
  portionsToEntry,
  roundMacros,
  sumMacros,
  todayIn,
} from '@/lib/nutrition/logging'
import { createClient } from '@/lib/supabase/server'

export type LogResult = { error: string } | undefined

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? 'A detail needs another look.'

/** Dates may be today or earlier, in the app's time zone. */
function notFuture(date: string): string | null {
  return date > todayIn(APP_TIME_ZONE) ? "You can't log a day that hasn't happened yet." : null
}

function refresh() {
  revalidatePath('/nutrition', 'layout')
}

/* ------------------------------------------------------------ estimate */

const descriptionSchema = z
  .string()
  .trim()
  .min(3, 'Describe what you ate in a few words.')
  .max(500, 'Keep it under 500 characters; split a big day into meals.')

/** Ask Claude for an estimate. Saves nothing: the user reviews it first. */
export async function estimateMealAction(text: string): Promise<MealEstimate | { error: string }> {
  await requireUser()
  const parsed = descriptionSchema.safeParse(text)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  return estimateMeal(parsed.data)
}

/* ---------------------------------------------------------------- log */

export async function logEntries(input: unknown): Promise<LogResult> {
  const parsed = logEntriesSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const future = notFuture(parsed.data.logged_date)
  if (future) return { error: future }

  const { supabase, user } = await requireUser()
  const { logged_date, meal_slot, entry_method, raw_input_text, ai_confidence_score, entries } = parsed.data
  const { error } = await supabase.from('food_logs').insert(
    entries.map((e) => ({
      ...e,
      user_id: user.id,
      logged_date,
      meal_slot,
      entry_method,
      raw_input_text: raw_input_text ?? null,
      ai_confidence_score: ai_confidence_score ?? null,
    }))
  )
  if (error) {
    console.error('[food] log failed:', error.message)
    return { error: "That didn't save just now. Your entry is still here, so try again." }
  }
  refresh()
}

export async function logPortions(input: unknown): Promise<LogResult> {
  const parsed = portionsSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const { logged_date, meal_slot, ...counts } = parsed.data
  return logEntries({
    logged_date,
    meal_slot,
    entry_method: 'hand_portion',
    entries: [portionsToEntry(counts)],
  })
}

export async function deleteFoodLog(id: string): Promise<LogResult> {
  const parsed = z.uuid().safeParse(id)
  if (!parsed.success) return
  const { supabase } = await requireUser()
  const { error } = await supabase.from('food_logs').delete().eq('id', parsed.data)
  if (error) {
    console.error('[food] delete failed:', error.message)
    return { error: "That didn't delete just now. Please try again." }
  }
  refresh()
}

/* --------------------------------------------------------- saved meals */

const saveMealSchema = z.object({
  name: z.string().trim().min(1, 'Give the meal a name.').max(80, 'Keep the name under 80 characters.'),
  meal_slot: z.enum(MEAL_SLOTS).nullable(),
  entry_ids: z.array(z.uuid()).min(1, 'Pick at least one food.').max(20),
})

/** Save logged entries as a reusable meal. */
export async function saveMeal(input: unknown): Promise<LogResult> {
  const parsed = saveMealSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  const { supabase, user } = await requireUser()
  const { data: rows, error: loadError } = await supabase
    .from('food_logs')
    .select('food_name, calories, protein_g, carbs_g, fats_g')
    .in('id', parsed.data.entry_ids)
    .order('created_at', { ascending: true })
  if (loadError || !rows?.length) {
    if (loadError) console.error('[food] save meal load failed:', loadError.message)
    return { error: "Those foods couldn't be found. Refresh and try again." }
  }

  const items = rows.map((r) => ({
    food_name: r.food_name,
    calories: Number(r.calories),
    protein_g: Number(r.protein_g),
    carbs_g: Number(r.carbs_g),
    fats_g: Number(r.fats_g),
  }))
  const t = roundMacros(sumMacros(items))
  const { error } = await supabase.from('saved_meals').insert({
    user_id: user.id,
    name: parsed.data.name,
    meal_slot: parsed.data.meal_slot,
    items,
    total_calories: t.calories,
    total_protein_g: t.protein_g,
    total_carbs_g: t.carbs_g,
    total_fats_g: t.fats_g,
  })
  if (error) {
    console.error('[food] save meal failed:', error.message)
    return { error: "That meal didn't save just now. Please try again." }
  }
  refresh()
}

const logSavedSchema = z.object({
  meal_id: z.uuid(),
  logged_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meal_slot: z.enum(MEAL_SLOTS, { error: 'Pick a meal.' }),
})

export async function logSavedMeal(input: unknown): Promise<LogResult> {
  const parsed = logSavedSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const future = notFuture(parsed.data.logged_date)
  if (future) return { error: future }

  const { supabase } = await requireUser()
  const { error } = await supabase.rpc('log_saved_meal', {
    p_meal_id: parsed.data.meal_id,
    p_date: parsed.data.logged_date,
    p_slot: parsed.data.meal_slot,
  })
  if (error) {
    console.error('[food] log saved meal failed:', error.message)
    return { error: "That meal didn't log just now. Please try again." }
  }
  refresh()
}

export async function deleteSavedMeal(id: string): Promise<LogResult> {
  const parsed = z.uuid().safeParse(id)
  if (!parsed.success) return
  const { supabase } = await requireUser()
  const { error } = await supabase.from('saved_meals').delete().eq('id', parsed.data)
  if (error) {
    console.error('[food] delete saved meal failed:', error.message)
    return { error: "That meal didn't delete just now. Please try again." }
  }
  refresh()
}
