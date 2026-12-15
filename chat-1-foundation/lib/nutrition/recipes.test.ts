import { describe, expect, it } from 'vitest'
import { normalizeRecipe, type RawRecipe } from '@/lib/ai/recipe-parse'
import { cleanIngredients, perServing, proteinDensity, recipeSchema, recipeTotals, servingAdvice } from './recipes'

const targets = { calories: 2300, protein_g: 140, carbs_g: 280, fats_g: 70 }

// Chicken burrito bowls for 4: roughly 2,400 kcal, 200 g protein.
const bowls = [
  { name: 'Chicken breast', amount: '1.5 lb raw', calories: 820, protein_g: 155, carbs_g: 0, fats_g: 18 },
  { name: 'White rice', amount: '1.5 cups dry', calories: 1000, protein_g: 20, carbs_g: 220, fats_g: 2 },
  { name: 'Black beans', amount: '1 can', calories: 330, protein_g: 21, carbs_g: 60, fats_g: 1 },
  { name: 'Olive oil', amount: '2 tbsp', calories: 240, protein_g: 0, carbs_g: 0, fats_g: 27 },
]

describe('per serving', () => {
  it('totals and divides by servings', () => {
    const t = recipeTotals(bowls)
    expect(t).toEqual({ calories: 2390, protein_g: 196, carbs_g: 280, fats_g: 48 })
    expect(perServing(t, 4)).toEqual({ calories: 598, protein_g: 49, carbs_g: 70, fats_g: 12 })
  })
  it('treats zero servings as one rather than dividing by zero', () => {
    expect(perServing({ calories: 100, protein_g: 10, carbs_g: 10, fats_g: 1 }, 0).calories).toBe(100)
  })
  it('measures protein density', () => {
    expect(proteinDensity({ calories: 500, protein_g: 40, carbs_g: 0, fats_g: 0 })).toBe(8)
  })
})

describe('servingAdvice', () => {
  const serving = perServing(recipeTotals(bowls), 4)

  it('sizes a protein-rich dinner to the calorie budget in quarter steps', () => {
    const a = servingAdvice(serving, targets, 'dinner')
    // Dinner budget is 30%: 690 kcal, so about 1.25 servings.
    expect(a.mealBudget.calories).toBe(690)
    expect(a.servings).toBe(1.25)
    expect(a.addOn).toBeNull()
    expect(a.summary).toMatch(/1.25 servings/)
  })

  it('suggests a protein add-on for a carb-heavy recipe and trims the portion to fit', () => {
    const pasta = { calories: 650, protein_g: 18, carbs_g: 100, fats_g: 18 }
    const a = servingAdvice(pasta, targets, 'dinner')
    expect(a.addOn).not.toBeNull()
    expect(a.macros.calories + a.addOn!.calories).toBeLessThanOrEqual(a.mealBudget.calories + 60)
    expect(a.summary).toMatch(/with/)
    // The add-on should close most of the meal's protein gap, not a token amount.
    expect(a.macros.protein_g + a.addOn!.protein_g).toBeGreaterThanOrEqual(a.mealBudget.protein_g * 0.85)
  })

  it('never recommends less than half or more than three servings', () => {
    expect(servingAdvice({ calories: 3000, protein_g: 100, carbs_g: 300, fats_g: 100 }, targets, 'snack').servings).toBe(0.5)
    expect(servingAdvice({ calories: 50, protein_g: 10, carbs_g: 1, fats_g: 0 }, targets, 'dinner').servings).toBe(3)
  })
})

describe('cleanIngredients', () => {
  it('drops bad rows and fixes contradictory calories', () => {
    const out = cleanIngredients([
      { name: '', amount: '', calories: 10, protein_g: 1, carbs_g: 1, fats_g: 0 },
      { name: 'Negative', amount: '', calories: -5, protein_g: 1, carbs_g: 1, fats_g: 0 },
      { name: 'Butter', amount: '2 tbsp', calories: 900, protein_g: 0.2, carbs_g: 0, fats_g: 23 },
    ])
    expect(out).toHaveLength(1)
    expect(out[0]!.calories).toBe(Math.round(0.2 * 4 + 23 * 9))
  })
})

describe('recipeSchema', () => {
  it('needs a name, servings and ingredients', () => {
    expect(recipeSchema.safeParse({ name: 'x', total_servings: 0, ingredients: bowls }).success).toBe(false)
    expect(recipeSchema.safeParse({ name: 'x', total_servings: 4, ingredients: [] }).success).toBe(false)
    expect(recipeSchema.safeParse({ name: 'Bowls', total_servings: 4, ingredients: bowls }).success).toBe(true)
  })
})

describe('normalizeRecipe (guardrail on Claude output)', () => {
  const raw = (over: Partial<RawRecipe> = {}): RawRecipe => ({
    is_recipe: true,
    name: 'Burrito bowls',
    servings: 4,
    ingredients: bowls,
    note: '',
    ...over,
  })
  it('keeps a good parse', () => {
    const r = normalizeRecipe(raw())
    if ('error' in r) throw new Error(r.error)
    expect(r.servings).toBe(4)
    expect(r.servingsAssumed).toBe(false)
    expect(r.ingredients).toHaveLength(4)
  })
  it('assumes 4 servings when the recipe does not say', () => {
    const r = normalizeRecipe(raw({ servings: 0 }))
    if ('error' in r) throw new Error(r.error)
    expect(r.servings).toBe(4)
    expect(r.servingsAssumed).toBe(true)
  })
  it('rejects non-recipes', () => {
    expect(normalizeRecipe(raw({ is_recipe: false, ingredients: [] }))).toHaveProperty('error')
  })
})
