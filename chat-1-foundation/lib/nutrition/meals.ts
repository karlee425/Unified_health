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
  eggs: { name: 'Eggs', protein: 12.6, carbs: 0.7, fat: 9.5, kcal: 143 },
  eggWhites: { name: 'Egg whites', protein: 10.9, carbs: 0.7, fat: 0.2, kcal: 52 },
  wholeGrainBread: { name: 'Whole-grain bread', protein: 13, carbs: 41, fat: 3.4, kcal: 247 },
  avocado: { name: 'Avocado', protein: 2, carbs: 8.5, fat: 14.7, kcal: 160 },
  whey: { name: 'Whey protein powder', protein: 80, carbs: 8, fat: 6, kcal: 400 },
  turkey: { name: 'Turkey breast (cooked)', protein: 29, carbs: 0, fat: 1.7, kcal: 135 },
  tortilla: { name: 'Whole-wheat tortilla', protein: 8, carbs: 46, fat: 7, kcal: 290 },
  tuna: { name: 'Canned tuna in water', protein: 23.6, carbs: 0, fat: 1, kcal: 109 },
  leanBeef: { name: 'Lean ground beef, 93% (cooked)', protein: 26.6, carbs: 0, fat: 9.2, kcal: 190 },
  quinoa: { name: 'Quinoa (cooked)', protein: 4.4, carbs: 21.3, fat: 1.9, kcal: 120 },
  tofu: { name: 'Firm tofu', protein: 17.3, carbs: 2.8, fat: 8.7, kcal: 144 },
  pasta: { name: 'Pasta (cooked)', protein: 5.8, carbs: 30.9, fat: 0.9, kcal: 158 },
  apple: { name: 'Apple', protein: 0.3, carbs: 13.8, fat: 0.2, kcal: 52 },
} satisfies Record<string, Food>

const FOOD_BY_NAME = new Map<string, Food>(Object.values(FOODS).map((food) => [food.name, food]))

export interface MealTemplate {
  /** Stable id, used by the weekly plan. */
  id: string
  name: string
  /** What the dish is, in plain words. */
  dish: string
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
    id: 'yogurt-oats',
    name: 'Breakfast',
    dish: 'Greek yogurt with oats, almonds and berries',
    share: 0.25,
    protein: FOODS.greekYogurt,
    carb: FOODS.oats,
    fat: FOODS.almonds,
    fixed: { food: FOODS.berries, grams: 100 },
    tip: 'Starting the day with protein helps with fullness through the morning.',
  },
  {
    id: 'chicken-rice',
    name: 'Lunch',
    dish: 'Chicken, rice and vegetables',
    share: 0.3,
    protein: FOODS.chicken,
    carb: FOODS.rice,
    fat: FOODS.oliveOil,
    fixed: { food: FOODS.mixedVeg, grams: 150 },
    tip: 'Half the plate vegetables, a quarter protein, a quarter starch is an easy way to eyeball it.',
  },
  {
    id: 'cottage-banana',
    name: 'Snack (before or after training)',
    dish: 'Cottage cheese, banana and peanut butter',
    share: 0.15,
    protein: FOODS.cottageCheese,
    carb: FOODS.banana,
    fat: FOODS.peanutButter,
    fixed: { food: FOODS.banana, grams: 0 },
    tip: 'On training days, have this 1 to 2 hours before or within 2 hours after your workout.',
  },
  {
    id: 'salmon-potato',
    name: 'Dinner',
    dish: 'Salmon, baked potato and greens',
    share: 0.3,
    protein: FOODS.salmon,
    leanProtein: FOODS.cod,
    carb: FOODS.potato,
    fat: FOODS.oliveOil,
    fixed: { food: FOODS.greens, grams: 150 },
    tip: 'Oily fish twice a week covers omega-3s; any lean protein works the rest of the time.',
  },
]

/** Extra dishes for the weekly plan, so a week has variety. Sized the same way. */
const MORE_MEALS: MealTemplate[] = [
  {
    id: 'eggs-toast',
    name: 'Breakfast',
    dish: 'Eggs and egg whites on whole-grain toast with avocado',
    share: 0.25,
    protein: FOODS.eggWhites,
    carb: FOODS.wholeGrainBread,
    fat: FOODS.avocado,
    fixed: { food: FOODS.eggs, grams: 100 },
    tip: 'Two whole eggs plus whites keeps the protein high without much extra fat.',
  },
  {
    id: 'protein-oats',
    name: 'Breakfast',
    dish: 'Protein oats with banana and peanut butter',
    share: 0.25,
    protein: FOODS.whey,
    carb: FOODS.oats,
    fat: FOODS.peanutButter,
    fixed: { food: FOODS.banana, grams: 100 },
    tip: 'Stir the protein powder in after cooking so it stays smooth.',
  },
  {
    id: 'turkey-wrap',
    name: 'Lunch',
    dish: 'Turkey and avocado wrap with salad',
    share: 0.3,
    protein: FOODS.turkey,
    carb: FOODS.tortilla,
    fat: FOODS.avocado,
    fixed: { food: FOODS.mixedVeg, grams: 120 },
    tip: 'Packs well for a work lunch.',
  },
  {
    id: 'tuna-bowl',
    name: 'Lunch',
    dish: 'Tuna rice bowl with avocado and vegetables',
    share: 0.3,
    protein: FOODS.tuna,
    carb: FOODS.rice,
    fat: FOODS.avocado,
    fixed: { food: FOODS.mixedVeg, grams: 150 },
    tip: 'A pantry lunch: canned tuna and microwave rice work fine.',
  },
  {
    id: 'yogurt-apple',
    name: 'Snack (before or after training)',
    dish: 'Greek yogurt, apple and almonds',
    share: 0.15,
    protein: FOODS.greekYogurt,
    carb: FOODS.apple,
    fat: FOODS.almonds,
    fixed: { food: FOODS.apple, grams: 0 },
    tip: 'Easy to take to the gym.',
  },
  {
    id: 'shake-banana',
    name: 'Snack (before or after training)',
    dish: 'Protein shake with a banana',
    share: 0.15,
    protein: FOODS.whey,
    carb: FOODS.banana,
    fat: FOODS.peanutButter,
    fixed: { food: FOODS.banana, grams: 0 },
    tip: 'Quick after a lift or a long run.',
  },
  {
    id: 'beef-quinoa',
    name: 'Dinner',
    dish: 'Lean beef, quinoa and greens',
    share: 0.3,
    protein: FOODS.leanBeef,
    carb: FOODS.quinoa,
    fat: FOODS.oliveOil,
    fixed: { food: FOODS.greens, grams: 150 },
    tip: 'Red meat once or twice a week is a good source of iron.',
  },
  {
    id: 'tofu-stirfry',
    name: 'Dinner',
    dish: 'Tofu and vegetable stir-fry with rice',
    share: 0.3,
    protein: FOODS.tofu,
    carb: FOODS.rice,
    fat: FOODS.oliveOil,
    fixed: { food: FOODS.mixedVeg, grams: 200 },
    tip: 'Press the tofu for 10 minutes first so it crisps up.',
  },
  {
    id: 'chicken-pasta',
    name: 'Dinner',
    dish: 'Chicken pasta with greens',
    share: 0.3,
    protein: FOODS.chicken,
    carb: FOODS.pasta,
    fat: FOODS.oliveOil,
    fixed: { food: FOODS.greens, grams: 120 },
    tip: 'Cook extra chicken for tomorrow\'s lunch.',
  },
]

/** Every built-in dish, for the weekly plan. */
export const MEAL_LIBRARY: ReadonlyArray<MealTemplate> = [...MEALS, ...MORE_MEALS]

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

/** Portions of one dish sized to a macro target, choosing the leaner protein when it fits better. */
export function buildTemplateMeal(meal: MealTemplate, target: Macros): MealPlan {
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
}

/** Each meal's share of the targets and a worked example with portions. */
export function buildMealPlan(targets: Pick<NutritionTargets, 'protein_g' | 'carbs_g' | 'fats_g'>): MealPlan[] {
  return MEALS.map((meal) =>
    buildTemplateMeal(meal, {
      protein: Math.round(targets.protein_g * meal.share),
      carbs: Math.round(targets.carbs_g * meal.share),
      fat: Math.round(targets.fats_g * meal.share),
    })
  )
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
