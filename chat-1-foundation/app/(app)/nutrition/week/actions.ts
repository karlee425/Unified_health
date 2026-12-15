'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { APP_TIME_ZONE } from '@/lib/constants'
import { getMealPlan, getPlanInputs } from '@/lib/data/food'
import { addDays, MEAL_SLOTS, todayIn } from '@/lib/nutrition/logging'
import { generateWeekPlan, swapSlot, weekStartOf } from '@/lib/nutrition/meal-plan'
import { createClient } from '@/lib/supabase/server'

export type PlanResult = { error: string } | undefined

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

/** Plans can be made for this week and next week. */
function plannableWeek(weekStart: unknown): string | null {
  const parsed = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(weekStart)
  if (!parsed.success) return null
  const thisWeek = weekStartOf(todayIn(APP_TIME_ZONE))
  return parsed.data === thisWeek || parsed.data === addDays(thisWeek, 7) ? parsed.data : null
}

const NO_TARGETS = 'Set your daily targets first, so the plan knows how much to put on the plate.'

function refresh() {
  revalidatePath('/nutrition', 'layout')
}

/** Build (or rebuild) a week's plan. */
export async function createWeekPlan(weekStart: string): Promise<PlanResult> {
  const week = plannableWeek(weekStart)
  if (!week) return { error: 'Plans can be made for this week or next week.' }
  const { supabase, user } = await requireUser()
  const inputs = await getPlanInputs()
  if (!inputs) return { error: NO_TARGETS }

  const plan = generateWeekPlan(week, inputs)
  const { error } = await supabase
    .from('meal_plans')
    .upsert(
      { user_id: user.id, week_start: week, plan, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,week_start' }
    )
  if (error) {
    console.error('[plan] save failed:', error.message)
    return { error: "The plan didn't save just now. Please try again." }
  }
  refresh()
}

const slotRef = z.object({
  week_start: z.string(),
  day: z.number().int().min(0).max(6),
  slot: z.enum(MEAL_SLOTS),
})

export async function swapPlannedMeal(input: unknown): Promise<PlanResult> {
  const parsed = slotRef.safeParse(input)
  const week = parsed.success ? plannableWeek(parsed.data.week_start) : null
  if (!parsed.success || !week) return { error: 'That meal could not be found.' }
  const { supabase } = await requireUser()
  const [plan, inputs] = await Promise.all([getMealPlan(week), getPlanInputs()])
  if (!plan) return { error: 'Make a plan for this week first.' }
  if (!inputs) return { error: NO_TARGETS }

  const next = swapSlot(plan, parsed.data.day, parsed.data.slot, inputs)
  const { error } = await supabase
    .from('meal_plans')
    .update({ plan: next, updated_at: new Date().toISOString() })
    .eq('week_start', week)
  if (error) {
    console.error('[plan] swap failed:', error.message)
    return { error: "That swap didn't save just now. Please try again." }
  }
  refresh()
}

/** Log a planned meal to its day. Only today or earlier. */
export async function logPlannedMeal(input: unknown): Promise<PlanResult> {
  const parsed = slotRef.safeParse(input)
  if (!parsed.success) return { error: 'That meal could not be found.' }
  const { supabase, user } = await requireUser()
  const plan = await getMealPlan(parsed.data.week_start)
  const day = plan?.days[parsed.data.day]
  const item = day?.meals[parsed.data.slot].item
  if (!day || !item) return { error: 'That meal could not be found.' }
  if (day.date > todayIn(APP_TIME_ZONE)) return { error: "You can log this once the day comes." }

  const slot = parsed.data.slot
  let error: { message: string } | null = null
  if (item.kind === 'saved') {
    ;({ error } = await supabase.rpc('log_saved_meal', { p_meal_id: item.ref, p_date: day.date, p_slot: slot }))
  } else {
    const name =
      item.kind === 'recipe'
        ? `${item.name}, ${item.detail}${item.addOn ? ` + ${item.addOn}` : ''}`
        : item.name
    ;({ error } = await supabase.from('food_logs').insert({
      user_id: user.id,
      logged_date: day.date,
      meal_slot: slot,
      entry_method: item.kind === 'recipe' ? 'recipe_portion' : 'meal_plan',
      food_name: name.slice(0, 120),
      serving_multiplier: item.servings ?? 1,
      ...item.macros,
    }))
  }
  if (error) {
    console.error('[plan] log failed:', error.message)
    return { error: "That didn't log just now. Please try again." }
  }
  refresh()
}
