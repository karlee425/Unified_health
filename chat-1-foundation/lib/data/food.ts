import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { addDays, sumMacros, type DayTotal, type EntryMethod, type MealSlot } from '@/lib/nutrition/logging'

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
