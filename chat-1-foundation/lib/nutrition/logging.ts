import { z } from 'zod'
import type { PrimaryGoal } from '@/lib/onboarding/options'

/**
 * Food logging: the pure pieces behind the Today view. Totals, what's left,
 * hand-portion estimates, top-up ideas and the weekly check-in.
 */

export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const
export type MealSlot = (typeof MEAL_SLOTS)[number]

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
}

export const ENTRY_METHODS = ['nlp_text', 'hand_portion', 'saved_meal', 'quick_add', 'recipe_portion', 'meal_plan'] as const
export type EntryMethod = (typeof ENTRY_METHODS)[number]

export interface MacroTotals {
  calories: number
  protein_g: number
  carbs_g: number
  fats_g: number
}

export const ZERO: MacroTotals = { calories: 0, protein_g: 0, carbs_g: 0, fats_g: 0 }

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/* --------------------------------------------------------------- dates */

/** Today's date (YYYY-MM-DD) in the given time zone. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return now.toLocaleDateString('en-CA', { timeZone })
}

/** Shift an ISO date by whole days. */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** A requested date if it is valid and not in the future, otherwise today. */
export function pickDate(requested: string | undefined, today: string): string {
  if (!requested || !ISO_DATE.test(requested)) return today
  if (Number.isNaN(new Date(`${requested}T12:00:00Z`).getTime())) return today
  return requested > today ? today : requested
}

/* -------------------------------------------------------------- schemas */

const grams = (label: string, max: number) =>
  z.number({ error: `${label} needs a number.` }).min(0, `${label} can't be negative.`).max(max, `${label} looks too high.`)

export const foodEntrySchema = z.object({
  food_name: z.string().trim().min(1, 'Give the food a name.').max(120, 'Keep the name under 120 characters.'),
  calories: grams('Calories', 5000),
  protein_g: grams('Protein', 400),
  carbs_g: grams('Carbs', 600),
  fats_g: grams('Fat', 300),
})
export type FoodEntryInput = z.infer<typeof foodEntrySchema>

export const logEntriesSchema = z.object({
  logged_date: z.string().regex(ISO_DATE, 'Pick a date.'),
  meal_slot: z.enum(MEAL_SLOTS, { error: 'Pick a meal.' }),
  entry_method: z.enum(ENTRY_METHODS),
  raw_input_text: z.string().max(1000).nullable().optional(),
  ai_confidence_score: z.number().min(0).max(1).nullable().optional(),
  entries: z.array(foodEntrySchema).min(1, 'Add at least one food.').max(20, 'That is a lot at once; split it up.'),
})
export type LogEntriesInput = z.infer<typeof logEntriesSchema>

/* -------------------------------------------------------------- totals */

export function sumMacros(
  rows: ReadonlyArray<{ [K in keyof MacroTotals]?: number | string | null }>
): MacroTotals {
  return rows.reduce<MacroTotals>(
    (acc, r) => ({
      calories: acc.calories + Number(r.calories ?? 0),
      protein_g: acc.protein_g + Number(r.protein_g ?? 0),
      carbs_g: acc.carbs_g + Number(r.carbs_g ?? 0),
      fats_g: acc.fats_g + Number(r.fats_g ?? 0),
    }),
    { ...ZERO }
  )
}

export function roundMacros(m: MacroTotals): MacroTotals {
  return {
    calories: Math.round(m.calories),
    protein_g: Math.round(m.protein_g),
    carbs_g: Math.round(m.carbs_g),
    fats_g: Math.round(m.fats_g),
  }
}

/** Calories implied by the macros (Atwater 4/4/9). */
export function kcalFromMacros(m: Pick<MacroTotals, 'protein_g' | 'carbs_g' | 'fats_g'>): number {
  return m.protein_g * 4 + m.carbs_g * 4 + m.fats_g * 9
}

/**
 * Keep an entry's calories consistent with its macros. If the stated calories
 * are more than 25% away from what the macros imply (and the gap is real, not
 * rounding on a small item), use the macro figure instead. Alcohol and sugar
 * alcohols make small gaps normal, so only large ones are corrected.
 */
export function reconcileCalories<T extends MacroTotals>(entry: T): T {
  const implied = kcalFromMacros(entry)
  const gap = Math.abs(entry.calories - implied)
  if (gap > 40 && gap > implied * 0.25) return { ...entry, calories: Math.round(implied) }
  return entry
}

export interface Targets extends MacroTotals {
  fiber_g?: number | null
}

export function remaining(targets: MacroTotals, eaten: MacroTotals): MacroTotals {
  return {
    calories: targets.calories - eaten.calories,
    protein_g: targets.protein_g - eaten.protein_g,
    carbs_g: targets.carbs_g - eaten.carbs_g,
    fats_g: targets.fats_g - eaten.fats_g,
  }
}

/** Progress 0..1+ toward a target (not clamped, so the UI can show "over"). */
export function progress(value: number, target: number): number {
  return target > 0 ? value / target : 0
}

/* -------------------------------------------------------- hand portions */

/**
 * Hand-portion method (Precision Nutrition style): one palm of protein, one
 * cupped hand of carbs, one fist of vegetables, one thumb of fats. Values are
 * a typical mixed-food average, so a day of portions lands within roughly
 * 10–15% of weighed intake, which is plenty for steady progress.
 */
export const HAND_PORTIONS = {
  protein: { label: 'Palm of protein', example: 'meat, fish, eggs, tofu, Greek yogurt', protein_g: 24, carbs_g: 2, fats_g: 5 },
  carbs: { label: 'Cupped hand of carbs', example: 'rice, oats, potato, fruit, bread', protein_g: 3, carbs_g: 25, fats_g: 1 },
  veg: { label: 'Fist of vegetables', example: 'greens, peppers, broccoli, salad', protein_g: 2, carbs_g: 6, fats_g: 0 },
  fats: { label: 'Thumb of fats', example: 'oil, butter, nuts, cheese, avocado', protein_g: 1, carbs_g: 1, fats_g: 9 },
} as const
export type PortionKind = keyof typeof HAND_PORTIONS
export const PORTION_KINDS = Object.keys(HAND_PORTIONS) as PortionKind[]

const portionCount = z.number().min(0).max(10)
export const portionsSchema = z
  .object({
    logged_date: z.string().regex(ISO_DATE, 'Pick a date.'),
    meal_slot: z.enum(MEAL_SLOTS, { error: 'Pick a meal.' }),
    protein: portionCount,
    carbs: portionCount,
    veg: portionCount,
    fats: portionCount,
  })
  .refine((p) => p.protein + p.carbs + p.veg + p.fats > 0, { message: 'Tap at least one portion.' })
export type PortionsInput = z.infer<typeof portionsSchema>

export function portionsToEntry(p: Record<PortionKind, number>): FoodEntryInput {
  const macros = PORTION_KINDS.reduce(
    (acc, kind) => ({
      protein_g: acc.protein_g + HAND_PORTIONS[kind].protein_g * p[kind],
      carbs_g: acc.carbs_g + HAND_PORTIONS[kind].carbs_g * p[kind],
      fats_g: acc.fats_g + HAND_PORTIONS[kind].fats_g * p[kind],
    }),
    { protein_g: 0, carbs_g: 0, fats_g: 0 }
  )
  const words: Record<PortionKind, [string, string]> = {
    protein: ['palm protein', 'palms protein'],
    carbs: ['cupped hand carbs', 'cupped hands carbs'],
    veg: ['fist veg', 'fists veg'],
    fats: ['thumb fats', 'thumbs fats'],
  }
  const name = PORTION_KINDS.filter((k) => p[k] > 0)
    .map((k) => `${p[k]} ${p[k] === 1 ? words[k][0] : words[k][1]}`)
    .join(', ')
  return { food_name: `Portions: ${name}`, ...macros, calories: Math.round(kcalFromMacros(macros)) }
}

/**
 * The day's targets expressed as hand portions, rounded to the half. Every
 * portion carries a little of each macro, so the counts are solved together
 * (a few rounds of substitution converge) rather than one macro at a time.
 * Vegetables are a floor of five fists, not a cap.
 */
export function targetsAsPortions(targets: MacroTotals): Record<PortionKind, number> {
  const H = HAND_PORTIONS
  const veg = 5
  let protein = targets.protein_g / H.protein.protein_g
  let carbs = targets.carbs_g / H.carbs.carbs_g
  let fats = targets.fats_g / H.fats.fats_g
  for (let i = 0; i < 6; i++) {
    protein = (targets.protein_g - carbs * H.carbs.protein_g - veg * H.veg.protein_g - fats * H.fats.protein_g) / H.protein.protein_g
    carbs = (targets.carbs_g - protein * H.protein.carbs_g - veg * H.veg.carbs_g - fats * H.fats.carbs_g) / H.carbs.carbs_g
    fats = (targets.fats_g - protein * H.protein.fats_g - carbs * H.carbs.fats_g) / H.fats.fats_g
  }
  const half = (n: number) => Math.max(0, Math.round(n * 2) / 2)
  return { protein: half(protein), carbs: half(carbs), veg, fats: half(fats) }
}

/* ------------------------------------------------------------- top-ups */

export interface TopUp {
  name: string
  serving: string
  protein_g: number
  carbs_g: number
  fats_g: number
  calories: number
}

/** Common, low-effort protein additions with real serving sizes (USDA, rounded). */
export const TOP_UPS: TopUp[] = [
  { name: 'Nonfat Greek yogurt', serving: '1 cup (227 g)', protein_g: 23, carbs_g: 8, fats_g: 1, calories: 130 },
  { name: 'Low-fat cottage cheese', serving: '1 cup (226 g)', protein_g: 28, carbs_g: 6, fats_g: 5, calories: 180 },
  { name: 'Protein shake (whey)', serving: '1 scoop in water', protein_g: 24, carbs_g: 3, fats_g: 1.5, calories: 120 },
  { name: 'Eggs', serving: '2 large', protein_g: 12.5, carbs_g: 1, fats_g: 10, calories: 145 },
  { name: 'Egg whites', serving: '1 cup (243 g)', protein_g: 26, carbs_g: 2, fats_g: 0.5, calories: 125 },
  { name: 'Canned tuna in water', serving: '1 can (142 g drained)', protein_g: 33, carbs_g: 0, fats_g: 1.5, calories: 150 },
  { name: 'Chicken breast', serving: '4 oz cooked (113 g)', protein_g: 35, carbs_g: 0, fats_g: 4, calories: 185 },
  { name: 'Turkey jerky', serving: '1 oz (28 g)', protein_g: 13, carbs_g: 3, fats_g: 1, calories: 80 },
  { name: 'Edamame', serving: '1 cup shelled (155 g)', protein_g: 18, carbs_g: 14, fats_g: 8, calories: 190 },
  { name: 'String cheese', serving: '2 sticks', protein_g: 14, carbs_g: 2, fats_g: 12, calories: 160 },
  { name: 'Milk (2%)', serving: '1 cup (244 g)', protein_g: 8, carbs_g: 12, fats_g: 5, calories: 122 },
]

/**
 * Up to `limit` easy foods that close the protein gap without pushing past the
 * day's remaining calories. Ranked by how well each fills the gap, with a
 * preference for protein-dense picks.
 */
export function suggestTopUps(left: MacroTotals, limit = 3): TopUp[] {
  if (left.protein_g < 8) return []
  const room = Math.max(left.calories, 0)
  return TOP_UPS.filter((t) => t.calories <= room + 50)
    .map((t) => {
      const fill = Math.min(t.protein_g, left.protein_g) / left.protein_g
      const density = t.protein_g / t.calories
      const fatPenalty = left.fats_g < t.fats_g ? 0.15 : 0
      return { t, score: fill + density * 2 - fatPenalty }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.t)
}

/* ------------------------------------------------------- weekly check-in */

export interface DayTotal extends MacroTotals {
  date: string
}

export interface WeeklyCheck {
  daysLogged: number
  average: MacroTotals
  /** Average as a share of target. */
  caloriesPct: number
  proteinPct: number
  /** One gentle sentence, or null when nothing needs saying. */
  nudge: string | null
  tone: 'good' | 'gentle'
}

const BUILD_GOALS: ReadonlyArray<PrimaryGoal> = ['hypertrophy', 'strength']

/**
 * Looks at the days that have any logs (unlogged days are not counted as zero,
 * since in low-stress mode skipping a day is expected). Needs at least three
 * logged days before saying anything.
 */
export function weeklyCheck(days: DayTotal[], targets: MacroTotals, goal: PrimaryGoal | null): WeeklyCheck {
  const logged = days.filter((d) => d.calories > 0)
  const n = logged.length
  const total = sumMacros(logged)
  const average = n
    ? roundMacros({
        calories: total.calories / n,
        protein_g: total.protein_g / n,
        carbs_g: total.carbs_g / n,
        fats_g: total.fats_g / n,
      })
    : { ...ZERO }
  const caloriesPct = progress(average.calories, targets.calories)
  const proteinPct = progress(average.protein_g, targets.protein_g)
  const base = { daysLogged: n, average, caloriesPct, proteinPct }

  if (n < 3) return { ...base, nudge: null, tone: 'good' }

  const building = goal !== null && BUILD_GOALS.includes(goal)
  if (building && caloriesPct < 0.85) {
    return {
      ...base,
      tone: 'gentle',
      nudge: `You've averaged about ${average.calories.toLocaleString('en-US')} kcal on the days you logged, around ${Math.round(
        (1 - caloriesPct) * 100
      )}% under target. Building muscle needs a small surplus, so an extra snack or a bigger portion of carbs at dinner would help.`,
    }
  }
  if (proteinPct < 0.8) {
    return {
      ...base,
      tone: 'gentle',
      nudge: `Protein has averaged about ${average.protein_g} g against ${targets.protein_g} g. A palm of protein at each meal, plus one high-protein snack, usually closes the gap.`,
    }
  }
  if (goal === 'fat_loss' && caloriesPct < 0.75) {
    return {
      ...base,
      tone: 'gentle',
      nudge:
        'You are eating well below target on the days you logged. Cutting harder than planned tends to cost muscle and energy, so it is fine to eat up to your number.',
    }
  }
  return {
    ...base,
    tone: 'good',
    nudge:
      proteinPct >= 0.9 && caloriesPct >= 0.9 && caloriesPct <= 1.1
        ? 'Nicely on track this week. Consistency like this is what drives results.'
        : null,
  }
}
