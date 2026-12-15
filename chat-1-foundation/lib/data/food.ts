import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getNutritionTargets } from '@/lib/data/trainer'
import { addDays, sumMacros, type DayTotal, type EntryMethod, type MealSlot } from '@/lib/nutrition/logging'
import { weekPlanSchema, type PlanInputs, type WeekPlan } from '@/lib/nutrition/meal-plan'

export interface FoodLog {
  id: string
  logged_date: string
  meal_slot: MealSlot
  entry_method: EntryMethod | null
  food_name: string
  calories: number
  protein_g: number
  carbs_g: number
  fats_g: number
  ai_confidence_score: number | null
  created_at: string
}

export interface SavedMeal {
  id: string
  name: string
  meal_slot: MealSlot | null
  items: Array<{ food_name: string; calories: number; protein_g: number; carbs_g: number; fats_g: number }>
  total_calories: number
  total_protein_g: number
  total_carbs_g: number
  total_fats_g: number
  use_count: number
}

const num = (v: unknown) => Number(v ?? 0)

/** Every entry for one day, oldest first. */
export const getFoodLogs = cache(async (date: string): Promise<FoodLog[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('food_logs')
    .select(
      'id, logged_date, meal_slot, entry_method, food_name, calories, protein_g, carbs_g, fats_g, ai_confidence_score, created_at'
    )
    .eq('logged_date', date)
    .order('created_at', { ascending: true })
  if (error) {
    console.error('[food] logs load failed:', error.message)
    return []
  }
  return (data ?? []).map((r) => ({
    ...r,
    calories: num(r.calories),
    protein_g: num(r.protein_g),
    carbs_g: num(r.carbs_g),
    fats_g: num(r.fats_g),
    ai_confidence_score: r.ai_confidence_score === null ? null : num(r.ai_confidence_score),
  })) as FoodLog[]
})

/** Daily totals for the `days` days ending on `endDate` (inclusive). Days with no logs are zero. */
export const getDailyTotals = cache(async (endDate: string, days = 7): Promise<DayTotal[]> => {
  const start = addDays(endDate, -(days - 1))
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('food_logs')
    .select('logged_date, calories, protein_g, carbs_g, fats_g')
    .gte('logged_date', start)
    .lte('logged_date', endDate)
  if (error) {
    console.error('[food] totals load failed:', error.message)
    return []
  }
  const byDate = new Map<string, typeof data>()
  for (const row of data ?? []) {
    byDate.set(row.logged_date, [...(byDate.get(row.logged_date) ?? []), row])
  }
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(start, i)
    return { date, ...sumMacros(byDate.get(date) ?? []) }
  })
})

/** Saved meals, most used first. */
export const getSavedMeals = cache(async (): Promise<SavedMeal[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('saved_meals')
    .select(
      'id, name, meal_slot, items, total_calories, total_protein_g, total_carbs_g, total_fats_g, use_count'
    )
    .order('use_count', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) {
    console.error('[food] saved meals load failed:', error.message)
    return []
  }
  return (data ?? []).map((r) => ({
    ...r,
    total_calories: num(r.total_calories),
    total_protein_g: num(r.total_protein_g),
    total_carbs_g: num(r.total_carbs_g),
    total_fats_g: num(r.total_fats_g),
  })) as SavedMeal[]
})

export interface Recipe {
  id: string
  name: string
  total_servings: number
  ingredients: Array<{ name: string; amount: string; calories: number; protein_g: number; carbs_g: number; fats_g: number }>
  per_serving_calories: number
  per_serving_protein_g: number
  per_serving_carbs_g: number
  per_serving_fats_g: number
  updated_at: string
}

const RECIPE_COLUMNS =
  'id, name, total_servings, ingredients, per_serving_calories, per_serving_protein_g, per_serving_carbs_g, per_serving_fats_g, updated_at'

function toRecipe(r: Record<string, unknown>): Recipe {
  return {
    ...(r as unknown as Recipe),
    total_servings: num(r.total_servings),
    per_serving_calories: num(r.per_serving_calories),
    per_serving_protein_g: num(r.per_serving_protein_g),
    per_serving_carbs_g: num(r.per_serving_carbs_g),
    per_serving_fats_g: num(r.per_serving_fats_g),
  }
}

/** The user's recipes, most recently changed first. */
export const getRecipes = cache(async (): Promise<Recipe[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase.from('recipes').select(RECIPE_COLUMNS).order('updated_at', { ascending: false })
  if (error) {
    console.error('[food] recipes load failed:', error.message)
    return []
  }
  return (data ?? []).map(toRecipe)
})

export const getRecipe = cache(async (id: string): Promise<Recipe | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase.from('recipes').select(RECIPE_COLUMNS).eq('id', id).maybeSingle()
  if (error) {
    console.error('[food] recipe load failed:', error.message)
    return null
  }
  return data ? toRecipe(data) : null
})

/** The stored plan for a week, or null. Malformed rows are treated as missing. */
export const getMealPlan = cache(async (weekStart: string): Promise<WeekPlan | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase.from('meal_plans').select('plan').eq('week_start', weekStart).maybeSingle()
  if (error) {
    console.error('[food] meal plan load failed:', error.message)
    return null
  }
  if (!data) return null
  const parsed = weekPlanSchema.safeParse(data.plan)
  if (!parsed.success) {
    console.error('[food] stored meal plan is malformed for', weekStart)
    return null
  }
  return parsed.data
})

/** Everything the planner needs: targets, recipes and saved meals. */
export async function getPlanInputs(): Promise<PlanInputs | null> {
  const [targets, recipes, savedMeals] = await Promise.all([getNutritionTargets(), getRecipes(), getSavedMeals()])
  if (!targets) return null
  return {
    targets,
    recipes: recipes.map((r) => ({
      id: r.id,
      name: r.name,
      total_servings: r.total_servings,
      per_serving: {
        calories: r.per_serving_calories,
        protein_g: r.per_serving_protein_g,
        carbs_g: r.per_serving_carbs_g,
        fats_g: r.per_serving_fats_g,
      },
    })),
    savedMeals: savedMeals.map((m) => ({
      id: m.id,
      name: m.name,
      meal_slot: m.meal_slot,
      totals: {
        calories: m.total_calories,
        protein_g: m.total_protein_g,
        carbs_g: m.total_carbs_g,
        fats_g: m.total_fats_g,
      },
      items: m.items.map((i) => i.food_name),
    })),
  }
}
