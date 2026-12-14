import type { ActivityLevel, BiologicalSex, PrimaryGoal } from '@/lib/onboarding/options'

/**
 * Daily calorie and macro targets from biometrics and goal. Pure functions.
 *
 * Energy: Mifflin–St Jeor resting energy times an activity factor, then a
 * goal adjustment. Protein is set per kilogram of body weight, fat as a share
 * of calories with a floor, and carbohydrate fills the rest.
 */

export interface NutritionInput {
  sex: BiologicalSex
  age: number
  height_cm: number
  weight_kg: number
  activity_level: ActivityLevel
  goal: PrimaryGoal
}

export interface NutritionTargets {
  calories: number
  protein_g: number
  carbs_g: number
  fats_g: number
  fiber_g: number
  water_l: number
  bmr_kcal: number
  maintenance_kcal: number
  /** True when the calorie floor raised the target above the goal adjustment. */
  floored: boolean
}

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  athlete: 1.9,
}

/** Calorie change from maintenance, as a fraction. */
export const GOAL_ADJUSTMENT: Record<PrimaryGoal, number> = {
  fat_loss: -0.2,
  hypertrophy: 0.1,
  strength: 0.05,
  endurance: 0,
  maintenance: 0,
}

/** Grams of protein per kg of (reference) body weight per day. */
export const PROTEIN_G_PER_KG: Record<PrimaryGoal, number> = {
  fat_loss: 2.2,
  hypertrophy: 2.0,
  strength: 1.8,
  endurance: 1.6,
  maintenance: 1.6,
}

const FAT_SHARE = 0.25
const FAT_MIN_G_PER_KG = 0.6
const MAX_DEFICIT_KCAL = 750
const MAX_SURPLUS_KCAL = 400
const CALORIE_FLOOR: Record<BiologicalSex, number> = { female: 1200, male: 1500, other: 1350 }

/** Mifflin–St Jeor resting energy expenditure in kcal/day. "Other" uses the midpoint of the two constants. */
export function mifflinStJeor(sex: BiologicalSex, weightKg: number, heightCm: number, age: number): number {
  const constant = sex === 'male' ? 5 : sex === 'female' ? -161 : -78
  return 10 * weightKg + 6.25 * heightCm - 5 * age + constant
}

/**
 * Body weight used for protein and fat. Above a BMI of 30, total weight
 * overstates lean mass, so the weight at a BMI of 27.5 is used instead.
 */
export function referenceWeightKg(weightKg: number, heightCm: number): number {
  const m = heightCm / 100
  const bmi = weightKg / (m * m)
  return bmi > 30 ? 27.5 * m * m : weightKg
}

const round = (n: number, step: number) => Math.round(n / step) * step

export function calculateTargets(input: NutritionInput): NutritionTargets {
  const bmr = mifflinStJeor(input.sex, input.weight_kg, input.height_cm, input.age)
  const maintenance = bmr * ACTIVITY_FACTORS[input.activity_level]

  const rawChange = maintenance * GOAL_ADJUSTMENT[input.goal]
  const change = Math.max(-MAX_DEFICIT_KCAL, Math.min(MAX_SURPLUS_KCAL, rawChange))
  const floor = CALORIE_FLOOR[input.sex]
  const goalCalories = maintenance + change
  const calories = round(Math.max(goalCalories, floor), 10)

  const refWeight = referenceWeightKg(input.weight_kg, input.height_cm)
  const protein = round(refWeight * PROTEIN_G_PER_KG[input.goal], 5)
  const fats = round(Math.max((calories * FAT_SHARE) / 9, refWeight * FAT_MIN_G_PER_KG), 5)
  const carbs = Math.max(0, round((calories - protein * 4 - fats * 9) / 4, 5))

  return {
    calories,
    protein_g: protein,
    carbs_g: carbs,
    fats_g: fats,
    // 14 g per 1,000 kcal (Dietary Guidelines for Americans).
    fiber_g: Math.round((calories / 1000) * 14),
    // About 35 ml per kg is a common starting point; thirst and training change it.
    water_l: Math.round(input.weight_kg * 0.035 * 10) / 10,
    bmr_kcal: Math.round(bmr),
    maintenance_kcal: round(maintenance, 10),
    floored: goalCalories < floor,
  }
}

export const NUTRITION_EVIDENCE = {
  energy: {
    claim: 'Your maintenance calories are estimated from your size, age and activity, then adjusted for your goal: about 20% below for fat loss, a little above for muscle and strength.',
    source: 'Mifflin et al. (1990), American Journal of Clinical Nutrition: resting energy expenditure equation.',
  },
  protein: {
    claim: 'Protein is set at 1.6 to 2.2 g per kg of body weight: the range where extra protein keeps supporting muscle gain from training, at the top when eating in a deficit.',
    source: 'Morton et al. (2018), British Journal of Sports Medicine; Helms et al. (2014), JISSN.',
  },
  distribution: {
    claim: 'Spreading protein over 3 to 4 meals of roughly 0.4 g per kg each makes the most of each meal for muscle repair.',
    source: 'Schoenfeld & Aragon (2018), Journal of the International Society of Sports Nutrition.',
  },
  fiber: {
    claim: 'Fiber is set at 14 g per 1,000 kcal, which supports fullness, digestion and heart health.',
    source: 'Dietary Guidelines for Americans, 2020–2025.',
  },
} as const

export const GOAL_SUMMARY: Record<PrimaryGoal, string> = {
  fat_loss: 'A moderate deficit with high protein, so the weight you lose is mostly fat, not muscle.',
  hypertrophy: 'A small surplus with plenty of protein: enough extra energy to build muscle without much fat gain.',
  strength: 'Just above maintenance, with enough carbohydrate to fuel heavy sessions.',
  endurance: 'Maintenance calories with carbohydrate as the main fuel for longer sessions.',
  maintenance: 'Maintenance calories with balanced macros to keep you where you are.',
}
