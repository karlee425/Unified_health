import type { NutritionTargets } from './targets'

/**
 * Meal guidance: how the day's targets split across meals, and one worked
 * example day with portions sized to hit them. Pure functions.
 *
 * Food values are per 100 g, as eaten, rounded from USDA FoodData Central.
 */

export interface Macros {
  protein: number
  carbs: number
  fat: number
}

export interface Food extends Macros {
  name: string
  kcal: number
}

const FOODS = {
  greekYogurt: { name: 'Nonfat Greek yogurt', protein: 10.3, carbs: 3.6, fat: 0.4, kcal: 59 },
  oats: { name: 'Rolled oats (dry)', protein: 13.2, carbs: 67.7, fat: 6.5, kcal: 379 },
  almonds: { name: 'Almonds', protein: 21.2, carbs: 21.6, fat: 49.9, kcal: 579 },
  berries: { name: 'Berries', protein: 0.7, carbs: 14.5, fat: 0.3, kcal: 57 },
  chicken: { name: 'Chicken breast (cooked)', protein: 31, carbs: 0, fat: 3.6, kcal: 165 },
  rice: { name: 'Rice (cooked)', protein: 2.7, carbs: 28.2, fat: 0.3, kcal: 130 },
  oliveOil: { name: 'Olive oil', protein: 0, carbs: 0, fat: 100, kcal: 884 },
  mixedVeg: { name: 'Mixed vegetables', protein: 2.4, carbs: 7, fat: 0.3, kcal: 40 },
  cottageCheese: { name: 'Low-fat cottage cheese', protein: 11.8, carbs: 3.4, fat: 2.3, kcal: 81 },
  banana: { name: 'Banana', protein: 1.1, carbs: 22.8, fat: 0.3, kcal: 89 },
  peanutButter: { name: 'Peanut butter', protein: 25, carbs: 20, fat: 50, kcal: 588 },
  salmon: { name: 'Salmon (cooked)', protein: 22, carbs: 0, fat: 12, kcal: 206 },
  cod: { name: 'White fish, like cod (cooked)', protein: 22.8, carbs: 0, fat: 0.9, kcal: 105 },
  potato: { name: 'Potato (baked)', protein: 2.5, carbs: 21, fat: 0.1, kcal: 93 },
  greens: { name: 'Green vegetables', protein: 2.5, carbs: 5, fat: 0.3, kcal: 33 },
} satisfies Record<string, Food>

const FOOD_BY_NAME = new Map<string, Food>(Object.values(FOODS).map((food) => [food.name, food]))

interface MealTemplate {
  name: string
  /** Share of the day's macros. */
  share: number
  protein: Food
  /** A leaner protein, used when it fits the targets better (e.g. in a deficit). */
  leanProtein?: Food
  carb: Food
  fat: Food
  /** A fixed portion that is always included (fruit or vegetables). */
  fixed: { food: Food; grams: number }
  tip: string
}

const MEALS: MealTemplate[] = [
  {
    name: 'Breakfast',
    share: 0.25,
    protein: FOODS.greekYogurt,
    carb: FOODS.oats,
    fat: FOODS.almonds,
    fixed: { food: FOODS.berries, grams: 100 },
    tip: 'Starting the day with protein helps with fullness through the morning.',
  },
  {
    name: 'Lunch',
    share: 0.3,
    protein: FOODS.chicken,
    carb: FOODS.rice,
    fat: FOODS.oliveOil,
    fixed: { food: FOODS.mixedVeg, grams: 150 },
    tip: 'Half the plate vegetables, a quarter protein, a quarter starch is an easy way to eyeball it.',
  },
  {
    name: 'Snack (before or after training)',
    share: 0.15,
    protein: FOODS.cottageCheese,
    carb: FOODS.banana,
    fat: FOODS.peanutButter,
    fixed: { food: FOODS.banana, grams: 0 },
    tip: 'On training days, have this 1 to 2 hours before or within 2 hours after your workout.',
  },
  {
    name: 'Dinner',
    share: 0.3,
    protein: FOODS.salmon,
    leanProtein: FOODS.cod,
    carb: FOODS.potato,
    fat: FOODS.oliveOil,
    fixed: { food: FOODS.greens, grams: 150 },
    tip: 'Oily fish twice a week covers omega-3s; any lean protein works the rest of the time.',
  },
]

export interface Portion {
  name: string
  grams: number
}

export interface MealPlan {
  name: string
  target: Macros & { kcal: number }
  portions: Portion[]
  actual: Macros & { kcal: number }
  tip: string
}

const macroKcal = (m: Macros) => m.protein * 4 + m.carbs * 4 + m.fat * 9

function totals(items: Array<{ food: Food; grams: number }>): Macros & { kcal: number } {
  const sum = { protein: 0, carbs: 0, fat: 0, kcal: 0 }
  for (const { food, grams } of items) {
    const f = grams / 100
    sum.protein += food.protein * f
    sum.carbs += food.carbs * f
    sum.fat += food.fat * f
    sum.kcal += food.kcal * f
  }
  return {
    protein: Math.round(sum.protein),
    carbs: Math.round(sum.carbs),
    fat: Math.round(sum.fat),
    kcal: Math.round(sum.kcal),
  }
}

/** Grams of each food that best hit a meal's protein, carbs and fat (non-negative, rounded to 5 g). */
export function solvePortions(meal: MealTemplate, target: Macros): Portion[] {
  const fixed = meal.fixed.grams / 100
  let p = 0
  let c = 0
  let f = 0
  // Gauss–Seidel on a small, diagonally dominant system, clamped at zero.
  for (let i = 0; i < 50; i++) {
    c = Math.max(
      0,
      (target.carbs - meal.protein.carbs * p - meal.fat.carbs * f - meal.fixed.food.carbs * fixed) / meal.carb.carbs
    )
    p = Math.max(
      0,
      (target.protein - meal.carb.protein * c - meal.fat.protein * f - meal.fixed.food.protein * fixed) /
        meal.protein.protein
    )
    f = Math.max(
      0,
      (target.fat - meal.protein.fat * p - meal.carb.fat * c - meal.fixed.food.fat * fixed) / meal.fat.fat
    )
  }
  const g = (units: number) => Math.round((units * 100) / 5) * 5

  const portions: Portion[] = [
    { name: meal.protein.name, grams: g(p) },
    { name: meal.carb.name, grams: g(c) },
    { name: meal.fat.name, grams: g(f) },
  ]
  if (meal.fixed.grams > 0) portions.push({ name: meal.fixed.food.name, grams: meal.fixed.grams })
  return portions.filter((x) => x.grams > 0)
}

/** Each meal's share of the targets and a worked example with portions. */
export function buildMealPlan(targets: Pick<NutritionTargets, 'protein_g' | 'carbs_g' | 'fats_g'>): MealPlan[] {
  return MEALS.map((meal) => {
    const target = {
      protein: Math.round(targets.protein_g * meal.share),
      carbs: Math.round(targets.carbs_g * meal.share),
      fat: Math.round(targets.fats_g * meal.share),
    }
    const candidates = meal.leanProtein ? [meal, { ...meal, protein: meal.leanProtein }] : [meal]
    const fits = candidates.map((m) => {
      const portions = solvePortions(m, target)
      const actual = totals(portions.map((x) => ({ food: FOOD_BY_NAME.get(x.name)!, grams: x.grams })))
      const miss =
        Math.abs(actual.protein - target.protein) + Math.abs(actual.carbs - target.carbs) + Math.abs(actual.fat - target.fat)
      return { portions, actual, miss }
    })
    const { portions, actual } = fits.reduce((a, b) => (b.miss < a.miss ? b : a))
    return {
      name: meal.name,
      target: { ...target, kcal: Math.round(macroKcal(target)) },
      portions,
      actual,
      tip: meal.tip,
    }
  })
}

/** Protein per main meal to aim for: about 0.4 g per kg, rounded to 5 g. */
export function proteinPerMeal(weightKg: number): number {
  return Math.round((weightKg * 0.4) / 5) * 5
}

export const SWAPS: ReadonlyArray<{ group: string; options: string }> = [
  { group: 'Protein', options: 'Chicken, turkey, lean beef, fish, eggs, Greek yogurt, cottage cheese, tofu, tempeh, lentils, edamame' },
  { group: 'Carbohydrate', options: 'Rice, potatoes, oats, whole-grain bread or pasta, quinoa, beans, fruit' },
  { group: 'Fat', options: 'Olive oil, avocado, nuts and nut butters, seeds, cheese, oily fish' },
]
