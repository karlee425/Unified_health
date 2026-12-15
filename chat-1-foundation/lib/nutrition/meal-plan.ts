import { z } from 'zod'
import { addDays, MEAL_SLOTS, roundMacros, sumMacros, type MacroTotals, type MealSlot } from './logging'
import { buildTemplateMeal, MEAL_LIBRARY, type MealTemplate, type Portion } from './meals'
import { SLOT_SHARE, servingAdvice } from './recipes'

/**
 * Weekly meal plan: picks a breakfast, lunch, dinner and snack for each day
 * from the user's recipes, saved meals and the built-in dishes, sized to the
 * day's targets. Pure and deterministic, so it is unit-tested.
 */

export type PlanItemKind = 'recipe' | 'saved' | 'template'

export interface PlanItem {
  /** kind:ref, unique per dish. */
  key: string
  kind: PlanItemKind
  ref: string
  name: string
  /** Portion in words: "1.25 servings", "as saved", or the grams of each food. */
  detail: string
  servings: number | null
  macros: MacroTotals
  /** Built-in dishes only: grams of each food, for the grocery list. */
  portions?: Portion[]
  /** Recipes only: a protein side suggested to round the meal out. */
  addOn?: string | null
}

export interface PlanSlot {
  item: PlanItem | null
  /** Dishes swapped out of this slot, so "swap" keeps moving forward. */
  skipped: string[]
}

export interface PlanDay {
  date: string
  meals: Record<MealSlot, PlanSlot>
}

export interface WeekPlan {
  week_start: string
  days: PlanDay[]
}

export interface PlanRecipe {
  id: string
  name: string
  total_servings: number
  per_serving: MacroTotals
}

export interface PlanSavedMeal {
  id: string
  name: string
  meal_slot: MealSlot | null
  totals: MacroTotals
  items: string[]
}

export interface PlanInputs {
  targets: MacroTotals
  recipes: PlanRecipe[]
  savedMeals: PlanSavedMeal[]
}

interface Candidate extends PlanItem {
  /** How many times it may appear in a week (recipes: the servings a batch makes). */
  maxUses: number
}

const TEMPLATE_SLOT: Record<string, MealSlot> = {
  Breakfast: 'breakfast',
  Lunch: 'lunch',
  'Snack (before or after training)': 'snack',
  Dinner: 'dinner',
}

/** Monday of the week containing `date` (ISO). */
export function weekStartOf(date: string): string {
  const d = new Date(`${date}T12:00:00Z`)
  const offset = (d.getUTCDay() + 6) % 7 // Monday = 0
  return addDays(date, -offset)
}

export function slotBudget(targets: MacroTotals, slot: MealSlot): MacroTotals {
  const share = SLOT_SHARE[slot]
  return roundMacros({
    calories: targets.calories * share,
    protein_g: targets.protein_g * share,
    carbs_g: targets.carbs_g * share,
    fats_g: targets.fats_g * share,
  })
}

function templateItem(t: MealTemplate, budget: MacroTotals): Candidate {
  const meal = buildTemplateMeal(t, { protein: budget.protein_g, carbs: budget.carbs_g, fat: budget.fats_g })
  return {
    key: `template:${t.id}`,
    kind: 'template',
    ref: t.id,
    name: t.dish,
    detail: meal.portions.map((p) => `${p.name} ${p.grams} g`).join(', '),
    servings: null,
    macros: {
      calories: meal.actual.kcal,
      protein_g: meal.actual.protein,
      carbs_g: meal.actual.carbs,
      fats_g: meal.actual.fat,
    },
    portions: meal.portions,
    maxUses: 7,
  }
}

/** Everything that could fill a slot, sized for it. */
export function candidatesFor(slot: MealSlot, inputs: PlanInputs): Candidate[] {
  const budget = slotBudget(inputs.targets, slot)
  const out: Candidate[] = []

  // Recipes are main meals: lunch and dinner. Leftovers cap how often a batch can appear.
  if (slot === 'lunch' || slot === 'dinner') {
    for (const r of inputs.recipes) {
      if (r.per_serving.calories <= 0) continue
      const a = servingAdvice(r.per_serving, inputs.targets, slot)
      const add = a.addOn
      const macros = add
        ? roundMacros(sumMacros([a.macros, { calories: add.calories, protein_g: add.protein_g, carbs_g: add.carbs_g, fats_g: add.fats_g }]))
        : a.macros
      out.push({
        key: `recipe:${r.id}`,
        kind: 'recipe',
        ref: r.id,
        name: r.name,
        detail: a.servings === 1 ? '1 serving' : `${a.servings} servings`,
        servings: a.servings,
        macros,
        addOn: add ? `${add.name}, ${add.serving}` : null,
        maxUses: Math.max(1, Math.floor(r.total_servings / a.servings)),
      })
    }
  }

  for (const m of inputs.savedMeals) {
    const fits = m.meal_slot ? m.meal_slot === slot : slot !== 'snack'
    if (!fits) continue
    out.push({
      key: `saved:${m.id}`,
      kind: 'saved',
      ref: m.id,
      name: m.name,
      detail: m.items.slice(0, 4).join(', '),
      servings: null,
      macros: roundMacros(m.totals),
      maxUses: 7,
    })
  }

  for (const t of MEAL_LIBRARY) {
    if (TEMPLATE_SLOT[t.name] === slot) out.push(templateItem(t, budget))
  }
  return out
}

function toItem(c: Candidate): PlanItem {
  const item: PlanItem & { maxUses?: number } = { ...c }
  delete item.maxUses
  return item
}

/** Lower is better. */
function score(c: Candidate, budget: MacroTotals, uses: number, ctx: { yesterday?: string; dinnerYesterday?: string }, slot: MealSlot) {
  const kcalMiss = budget.calories > 0 ? Math.abs(c.macros.calories - budget.calories) / budget.calories : 0
  const proteinShort = budget.protein_g > 0 ? Math.max(0, budget.protein_g - c.macros.protein_g) / budget.protein_g : 0
  let s = kcalMiss + 1.5 * proteinShort + 0.35 * uses
  if (c.kind === 'template') s += 0.12 // prefer the user's own food
  if (ctx.yesterday === c.key) s += 0.3 // avoid the same thing two days running...
  if (slot === 'lunch' && c.kind === 'recipe' && ctx.dinnerYesterday === c.key) s -= 0.45 // ...except leftovers
  return s
}

/** Small stable hash, for deterministic tie-breaks that still vary by day. */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967295
}

function usesIn(plan: PlanDay[], except?: { day: number; slot: MealSlot }): Map<string, number> {
  const uses = new Map<string, number>()
  plan.forEach((d, i) =>
    MEAL_SLOTS.forEach((s) => {
      if (except && except.day === i && except.slot === s) return
      const key = d.meals[s]?.item?.key
      if (key) uses.set(key, (uses.get(key) ?? 0) + 1)
    })
  )
  return uses
}

function pick(
  slot: MealSlot,
  dayIndex: number,
  days: PlanDay[],
  inputs: PlanInputs,
  exclude: ReadonlySet<string>,
  except?: { day: number; slot: MealSlot }
): PlanItem | null {
  const budget = slotBudget(inputs.targets, slot)
  const uses = usesIn(days, except)
  const prev = days[dayIndex - 1]
  const ctx = { yesterday: prev?.meals[slot]?.item?.key, dinnerYesterday: prev?.meals.dinner?.item?.key }
  const date = days[dayIndex]?.date ?? String(dayIndex)
  const ranked = candidatesFor(slot, inputs)
    .filter((c) => !exclude.has(c.key) && (uses.get(c.key) ?? 0) < c.maxUses)
    .map((c) => ({ c, s: score(c, budget, uses.get(c.key) ?? 0, ctx, slot) + hash(c.key + date + slot) * 0.08 }))
    .sort((a, b) => a.s - b.s)
  const best = ranked[0]?.c
  if (!best) return null
  return toItem(best)
}

const emptyMeals = (): Record<MealSlot, PlanSlot> => ({
  breakfast: { item: null, skipped: [] },
  lunch: { item: null, skipped: [] },
  dinner: { item: null, skipped: [] },
  snack: { item: null, skipped: [] },
})

/** Build a full week. Dinner is chosen before lunch each day so lunch can use last night's leftovers. */
export function generateWeekPlan(weekStart: string, inputs: PlanInputs): WeekPlan {
  const days: PlanDay[] = Array.from({ length: 7 }, (_, i) => ({ date: addDays(weekStart, i), meals: emptyMeals() }))
  const order: MealSlot[] = ['dinner', 'lunch', 'breakfast', 'snack']
  days.forEach((day, i) => {
    for (const slot of order) day.meals[slot].item = pick(slot, i, days, inputs, new Set())
  })
  return { week_start: weekStart, days }
}

/** Replace one slot with the next-best dish that hasn't been swapped out of it yet. */
export function swapSlot(plan: WeekPlan, dayIndex: number, slot: MealSlot, inputs: PlanInputs): WeekPlan {
  const days: PlanDay[] = structuredClone(plan.days)
  const current = days[dayIndex]?.meals[slot]
  if (!current) return plan
  let skipped = current.item ? [...new Set([...current.skipped, current.item.key])] : current.skipped
  let next = pick(slot, dayIndex, days, inputs, new Set(skipped), { day: dayIndex, slot })
  if (!next) {
    // Went through everything: start the cycle again, still avoiding the current dish.
    skipped = current.item ? [current.item.key] : []
    next = pick(slot, dayIndex, days, inputs, new Set(skipped), { day: dayIndex, slot })
  }
  days[dayIndex]!.meals[slot] = { item: next ?? current.item, skipped }
  return { ...plan, days }
}

export function dayTotals(day: PlanDay): MacroTotals {
  return roundMacros(sumMacros(MEAL_SLOTS.map((s) => day.meals[s].item?.macros ?? {})))
}

/* --------------------------------------------------------------- groceries */

export interface GroceryList {
  /** Built-in dishes: grams of each food across the week. */
  foods: Array<{ name: string; grams: number }>
  /** Recipes: how many batches to cook, and their ingredients. */
  recipes: Array<{ id: string; name: string; meals: number; servings: number; batches: number }>
  /** Saved meals: how many times, and what's in them. */
  saved: Array<{ id: string; name: string; times: number; items: string[] }>
}

export function groceryList(plan: WeekPlan, inputs: Pick<PlanInputs, 'recipes' | 'savedMeals'>): GroceryList {
  const foods = new Map<string, number>()
  const recipes = new Map<string, { meals: number; servings: number }>()
  const saved = new Map<string, number>()

  for (const day of plan.days) {
    for (const slot of MEAL_SLOTS) {
      const item = day.meals[slot].item
      if (!item) continue
      if (item.kind === 'template') {
        for (const p of item.portions ?? []) foods.set(p.name, (foods.get(p.name) ?? 0) + p.grams)
      } else if (item.kind === 'recipe') {
        const r = recipes.get(item.ref) ?? { meals: 0, servings: 0 }
        recipes.set(item.ref, { meals: r.meals + 1, servings: r.servings + (item.servings ?? 1) })
      } else {
        saved.set(item.ref, (saved.get(item.ref) ?? 0) + 1)
      }
    }
  }

  return {
    foods: [...foods]
      .map(([name, grams]) => ({ name, grams: Math.round(grams / 10) * 10 }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    recipes: [...recipes].flatMap(([id, r]) => {
      const recipe = inputs.recipes.find((x) => x.id === id)
      if (!recipe) return []
      const batches = Math.max(1, Math.ceil(r.servings / recipe.total_servings - 0.05))
      return [{ id, name: recipe.name, meals: r.meals, servings: r.servings, batches }]
    }),
    saved: [...saved].flatMap(([id, times]) => {
      const m = inputs.savedMeals.find((x) => x.id === id)
      return m ? [{ id, name: m.name, times, items: m.items }] : []
    }),
  }
}

/* ------------------------------------------------------------------ schema */

const macroSchema = z.object({
  calories: z.number().min(0),
  protein_g: z.number().min(0),
  carbs_g: z.number().min(0),
  fats_g: z.number().min(0),
})

const itemSchema = z.object({
  key: z.string(),
  kind: z.enum(['recipe', 'saved', 'template']),
  ref: z.string(),
  name: z.string(),
  detail: z.string(),
  servings: z.number().nullable(),
  macros: macroSchema,
  portions: z.array(z.object({ name: z.string(), grams: z.number() })).optional(),
  addOn: z.string().nullable().optional(),
})

const slotSchema = z.object({ item: itemSchema.nullable(), skipped: z.array(z.string()) })

/** Validates a plan read back from the database. */
export const weekPlanSchema = z.object({
  week_start: z.string(),
  days: z
    .array(
      z.object({
        date: z.string(),
        meals: z.object({ breakfast: slotSchema, lunch: slotSchema, dinner: slotSchema, snack: slotSchema }),
      })
    )
    .length(7),
})
