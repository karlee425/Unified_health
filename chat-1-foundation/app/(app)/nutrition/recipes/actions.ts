'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { parseRecipe, type ParsedRecipe } from '@/lib/ai/recipe-parse'
import { APP_TIME_ZONE } from '@/lib/constants'
import { MEAL_SLOTS, todayIn } from '@/lib/nutrition/logging'
import { perServing, recipeSchema, recipeTotals, scale } from '@/lib/nutrition/recipes'
import { createClient } from '@/lib/supabase/server'

export type RecipeResult = { error: string } | undefined

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? 'A detail needs another look.'

const pastedSchema = z
  .string()
  .trim()
  .min(10, 'Paste the ingredient list, with amounts.')
  .max(8000, 'That is very long; paste just the ingredients and servings.')

/** Ask Claude to read a pasted recipe. Saves nothing: the user reviews it first. */
export async function analyzeRecipe(text: string): Promise<ParsedRecipe | { error: string }> {
  await requireUser()
  const parsed = pastedSchema.safeParse(text)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  return parseRecipe(parsed.data)
}

/** Create (no id) or update a recipe. Per-serving numbers are always computed here. */
export async function saveRecipe(input: unknown, id?: string): Promise<RecipeResult> {
  const parsed = recipeSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }
  const recipeId = id ? z.uuid().safeParse(id) : null
  if (recipeId && !recipeId.success) return { error: 'That recipe could not be found.' }

  const { supabase, user } = await requireUser()
  const { name, total_servings, ingredients, source_text } = parsed.data
  const s = perServing(recipeTotals(ingredients), total_servings)
  const row = {
    name,
    total_servings,
    ingredients,
    per_serving_calories: s.calories,
    per_serving_protein_g: s.protein_g,
    per_serving_carbs_g: s.carbs_g,
    per_serving_fats_g: s.fats_g,
    updated_at: new Date().toISOString(),
  }

  let savedId = recipeId?.data
  if (savedId) {
    const { error } = await supabase.from('recipes').update(row).eq('id', savedId)
    if (error) {
      console.error('[recipes] update failed:', error.message)
      return { error: "Your changes didn't save just now. Please try again." }
    }
  } else {
    const { data, error } = await supabase
      .from('recipes')
      .insert({ ...row, user_id: user.id, source_text: source_text ?? null })
      .select('id')
      .single()
    if (error || !data) {
      console.error('[recipes] insert failed:', error?.message)
      return { error: "That recipe didn't save just now. Your entry is still here, so try again." }
    }
    savedId = data.id
  }

  revalidatePath('/nutrition/recipes', 'layout')
  redirect(`/nutrition/recipes/${savedId}`)
}

export async function deleteRecipe(id: string): Promise<RecipeResult> {
  const parsed = z.uuid().safeParse(id)
  if (!parsed.success) return
  const { supabase } = await requireUser()
  const { error } = await supabase.from('recipes').delete().eq('id', parsed.data)
  if (error) {
    console.error('[recipes] delete failed:', error.message)
    return { error: "That recipe didn't delete just now. Please try again." }
  }
  revalidatePath('/nutrition/recipes', 'layout')
  redirect('/nutrition/recipes')
}

const logPortionSchema = z.object({
  recipe_id: z.uuid(),
  servings: z.number().min(0.25, 'At least a quarter serving.').max(10, 'Up to 10 servings.'),
  meal_slot: z.enum(MEAL_SLOTS, { error: 'Pick a meal.' }),
})

/** Log a portion of a recipe to today. Macros come from the stored recipe, not the client. */
export async function logRecipePortion(input: unknown): Promise<RecipeResult> {
  const parsed = logPortionSchema.safeParse(input)
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  const { supabase, user } = await requireUser()
  const { data: r, error: loadError } = await supabase
    .from('recipes')
    .select('name, per_serving_calories, per_serving_protein_g, per_serving_carbs_g, per_serving_fats_g')
    .eq('id', parsed.data.recipe_id)
    .maybeSingle()
  if (loadError || !r) return { error: 'That recipe could not be found.' }

  const { servings, meal_slot } = parsed.data
  const m = scale(
    {
      calories: Number(r.per_serving_calories),
      protein_g: Number(r.per_serving_protein_g),
      carbs_g: Number(r.per_serving_carbs_g),
      fats_g: Number(r.per_serving_fats_g),
    },
    servings
  )
  const label = servings === 1 ? '1 serving' : `${servings} servings`
  const { error } = await supabase.from('food_logs').insert({
    user_id: user.id,
    logged_date: todayIn(APP_TIME_ZONE),
    meal_slot,
    entry_method: 'recipe_portion',
    food_name: `${r.name}, ${label}`.slice(0, 120),
    serving_multiplier: servings,
    ...m,
  })
  if (error) {
    console.error('[recipes] log portion failed:', error.message)
    return { error: "That didn't log just now. Please try again." }
  }
  revalidatePath('/nutrition', 'layout')
}
