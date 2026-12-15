import { describe, expect, it } from 'vitest'
import { MEAL_SLOTS } from './logging'
import {
  dayTotals,
  generateWeekPlan,
  groceryList,
  swapSlot,
  weekPlanSchema,
  weekStartOf,
  type PlanInputs,
} from './meal-plan'

const targets = { calories: 2300, protein_g: 140, carbs_g: 280, fats_g: 70 }
const none: PlanInputs = { targets, recipes: [], savedMeals: [] }

const withOwnFood: PlanInputs = {
  targets,
  recipes: [
    {
      id: 'r-bowls',
      name: 'Chicken burrito bowls',
      total_servings: 4,
      per_serving: { calories: 598, protein_g: 49, carbs_g: 70, fats_g: 12 },
    },
  ],
  savedMeals: [
    {
      id: 's-yogurt',
      name: 'Yogurt bowl',
      meal_slot: 'breakfast',
      totals: { calories: 560, protein_g: 38, carbs_g: 70, fats_g: 14 },
      items: ['Greek yogurt', 'Granola', 'Berries'],
    },
  ],
}

describe('weekStartOf', () => {
  it('finds Monday', () => {
    expect(weekStartOf('2026-12-15')).toBe('2026-12-14') // Tuesday
    expect(weekStartOf('2026-12-14')).toBe('2026-12-14') // Monday
    expect(weekStartOf('2026-12-20')).toBe('2026-12-14') // Sunday
  })
})

describe('generateWeekPlan', () => {
  it('fills every slot of every day from built-in dishes alone', () => {
    const plan = generateWeekPlan('2026-12-14', none)
    expect(plan.days.map((d) => d.date)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ])
    for (const d of plan.days) for (const s of MEAL_SLOTS) expect(d.meals[s].item).not.toBeNull()
    expect(weekPlanSchema.safeParse(plan).success).toBe(true)
  })

  it('lands each day near the calorie and protein targets', () => {
    for (const inputs of [none, withOwnFood]) {
      for (const d of generateWeekPlan('2026-12-14', inputs).days) {
        const t = dayTotals(d)
        expect(Math.abs(t.calories - targets.calories) / targets.calories).toBeLessThan(0.12)
        expect(t.protein_g).toBeGreaterThanOrEqual(targets.protein_g * 0.85)
      }
    }
  })

  it('varies dinners across the week', () => {
    const dinners = new Set(generateWeekPlan('2026-12-14', none).days.map((d) => d.meals.dinner.item!.key))
    expect(dinners.size).toBeGreaterThanOrEqual(3)
  })

  it("uses the user's own recipes and saved meals, within the batch size", () => {
    const plan = generateWeekPlan('2026-12-14', withOwnFood)
    const keys = plan.days.flatMap((d) => MEAL_SLOTS.map((s) => d.meals[s].item!.key))
    const bowls = keys.filter((k) => k === 'recipe:r-bowls').length
    expect(bowls).toBeGreaterThan(0)
    // 4 servings at 1.25 a meal is 3 meals from one batch.
    expect(bowls).toBeLessThanOrEqual(3)
    expect(keys).toContain('saved:s-yogurt')
  })

  it('puts leftovers from dinner into the next day’s lunch', () => {
    const plan = generateWeekPlan('2026-12-14', withOwnFood)
    const i = plan.days.findIndex((d) => d.meals.dinner.item?.key === 'recipe:r-bowls')
    expect(i).toBeGreaterThanOrEqual(0)
    if (i < 6) expect(plan.days[i + 1]!.meals.lunch.item?.key).toBe('recipe:r-bowls')
  })

  it('is deterministic', () => {
    expect(generateWeekPlan('2026-12-14', withOwnFood)).toEqual(generateWeekPlan('2026-12-14', withOwnFood))
  })
})

describe('swapSlot', () => {
  it('moves to a different dish each time and eventually cycles', () => {
    let plan = generateWeekPlan('2026-12-14', none)
    const seen = new Set([plan.days[2]!.meals.dinner.item!.key])
    for (let i = 0; i < 4; i++) {
      const before = plan.days[2]!.meals.dinner.item!.key
      plan = swapSlot(plan, 2, 'dinner', none)
      const after = plan.days[2]!.meals.dinner.item!.key
      expect(after).not.toBe(before)
      seen.add(after)
    }
    expect(seen.size).toBeGreaterThanOrEqual(3)
  })
  it('leaves other slots alone', () => {
    const plan = generateWeekPlan('2026-12-14', none)
    const swapped = swapSlot(plan, 0, 'lunch', none)
    expect(swapped.days[0]!.meals.dinner).toEqual(plan.days[0]!.meals.dinner)
    expect(swapped.days[1]).toEqual(plan.days[1])
  })
})

describe('groceryList', () => {
  it('sums grams of built-in foods and counts recipe batches', () => {
    const plan = generateWeekPlan('2026-12-14', withOwnFood)
    const list = groceryList(plan, withOwnFood)
    expect(list.foods.length).toBeGreaterThan(3)
    for (const f of list.foods) expect(f.grams).toBeGreaterThan(0)
    const bowls = list.recipes.find((r) => r.id === 'r-bowls')
    expect(bowls?.batches).toBe(1)
    expect(list.saved.find((s) => s.id === 's-yogurt')?.times).toBeGreaterThan(0)
  })
})
