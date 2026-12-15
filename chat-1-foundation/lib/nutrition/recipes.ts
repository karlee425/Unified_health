import { z } from 'zod'
import {
  TOP_UPS,
  reconcileCalories,
  roundMacros,
  sumMacros,
  type MacroTotals,
  type MealSlot,
  type TopUp,
} from './logging'

/**
 * Recipes: per-serving nutrition, and how much of a recipe to eat so a meal
 * fits the day's targets. Pure functions.
 */

export interface Ingredient extends MacroTotals {
  name: string
  amount: string
}

/** Share of the day's targets that each meal is sized to (matches the meal guidance). */
export const SLOT_SHARE: Record<MealSlot, number> = {
  breakfast: 0.25,
  lunch: 0.3,
  dinner: 0.3,
  snack: 0.15,
}

const num = (label: string, max: number) =>
  z.number({ error: `${label} needs a number.` }).min(0, `${label} can't be negative.`).max(max, `${label} looks too high.`)

export const ingredientSchema = z.object({
  name: z.string().trim().min(1, 'Every ingredient needs a name.').max(120),
  amount: z.string().trim().max(60).default(''),
  calories: num('Calories', 10000),
  protein_g: num('Protein', 1000),
  carbs_g: num('Carbs', 1500),
  fats_g: num('Fat', 1000),
})

export const recipeSchema = z.object({
  name: z.string().trim().min(1, 'Give the recipe a name.').max(100, 'Keep the name under 100 characters.'),
  total_servings: z
    .number({ error: 'How many servings does it make?' })
    .min(0.5, 'At least half a serving.')
    .max(50, 'Up to 50 servings.'),
  ingredients: z.array(ingredientSchema).min(1, 'Add at least one ingredient.').max(60, 'Up to 60 ingredients.'),
  source_text: z.string().max(8000).nullable().optional(),
})
export type RecipeInput = z.infer<typeof recipeSchema>

export function recipeTotals(ingredients: ReadonlyArray<MacroTotals>): MacroTotals {
  return roundMacros(sumMacros(ingredients))
}

export function perServing(totals: MacroTotals, servings: number): MacroTotals {
  const s = servings > 0 ? servings : 1
  const r1 = (n: number) => Math.round((n / s) * 10) / 10
  return {
    calories: Math.round(totals.calories / s),
    protein_g: r1(totals.protein_g),
    carbs_g: r1(totals.carbs_g),
    fats_g: r1(totals.fats_g),
  }
}

/** Scale one serving's macros by a number of servings. */
export function scale(serving: MacroTotals, servings: number): MacroTotals {
  return roundMacros({
    calories: serving.calories * servings,
    protein_g: serving.protein_g * servings,
    carbs_g: serving.carbs_g * servings,
    fats_g: serving.fats_g * servings,
  })
}

/** Grams of protein per 100 kcal: about 7+ is lean, under 4 is light on protein. */
export function proteinDensity(m: MacroTotals): number {
  return m.calories > 0 ? Math.round((m.protein_g / m.calories) * 1000) / 10 : 0
}

export interface ServingAdvice {
  slot: MealSlot
  /** Recommended servings, in quarter steps. */
  servings: number
  macros: MacroTotals
  mealBudget: MacroTotals
  /** Protein still short for this meal at the recommended portion, if meaningful. */
  proteinShort: number
  /** A simple add-on that closes most of the protein gap without blowing the budget. */
  addOn: TopUp | null
  summary: string
}

const quarter = (n: number) => Math.round(n * 4) / 4

/**
 * How much of a recipe fits a meal. Sizes the portion to the meal's calorie
 * budget, then checks protein: if the portion leaves the meal well short on
 * protein, suggests a protein add-on and trims the portion to make room.
 */
export function servingAdvice(serving: MacroTotals, targets: MacroTotals, slot: MealSlot): ServingAdvice {
  const share = SLOT_SHARE[slot]
  const mealBudget = roundMacros({
    calories: targets.calories * share,
    protein_g: targets.protein_g * share,
    carbs_g: targets.carbs_g * share,
    fats_g: targets.fats_g * share,
  })

  const clamp = (n: number) => Math.min(3, Math.max(0.5, quarter(n)))
  let servings = serving.calories > 0 ? clamp(mealBudget.calories / serving.calories) : 1
  let macros = scale(serving, servings)
  let proteinShort = Math.round(mealBudget.protein_g - macros.protein_g)
  let addOn: TopUp | null = null

  if (proteinShort >= 10) {
    // Pick the add-on that best closes the gap per calorie, then trim the portion to fit it.
    addOn =
      TOP_UPS
        .filter((t) => t.calories <= mealBudget.calories * 0.5)
        // Close as much of the gap as possible; among those, spend the fewest calories.
        .map((t) => ({ t, score: Math.min(t.protein_g, proteinShort) * 10 - t.calories / 10 }))
        .sort((a, b) => b.score - a.score)[0]?.t ?? null
    if (addOn) {
      // Round down here so the portion plus the add-on stays within the meal budget.
      const room = (mealBudget.calories - addOn.calories) / serving.calories
      servings = serving.calories > 0 ? Math.min(3, Math.max(0.5, Math.floor(room * 4) / 4)) : servings
      macros = scale(serving, servings)
      proteinShort = Math.max(0, Math.round(mealBudget.protein_g - macros.protein_g - addOn.protein_g))
    }
  } else {
    proteinShort = Math.max(0, proteinShort)
  }

  const portion = servings === 1 ? '1 serving' : `${servings} servings`
  const summary = addOn
    ? `Have ${portion} with ${addOn.name.toLowerCase()} (${addOn.serving}) to reach about ${
        macros.protein_g + Math.round(addOn.protein_g)
      } g protein.`
    : `Have ${portion} for about ${macros.calories} kcal and ${macros.protein_g} g protein.`

  return { slot, servings, macros, mealBudget, proteinShort, addOn, summary }
}

/** Tidy AI-parsed ingredients: drop impossible values, keep calories consistent with macros. */
export function cleanIngredients(raw: ReadonlyArray<Ingredient>): Ingredient[] {
  const out: Ingredient[] = []
  for (const i of raw.slice(0, 60)) {
    const v = [i.calories, i.protein_g, i.carbs_g, i.fats_g]
    if (!i.name.trim() || v.some((x) => !Number.isFinite(x) || x < 0)) continue
    if (i.calories > 10000 || i.protein_g > 1000 || i.carbs_g > 1500 || i.fats_g > 1000) continue
    const r1 = (n: number) => Math.round(n * 10) / 10
    out.push(
      reconcileCalories({
        name: i.name.trim().slice(0, 120),
        amount: i.amount.trim().slice(0, 60),
        calories: Math.round(i.calories),
        protein_g: r1(i.protein_g),
        carbs_g: r1(i.carbs_g),
        fats_g: r1(i.fats_g),
      })
    )
  }
  return out
}
