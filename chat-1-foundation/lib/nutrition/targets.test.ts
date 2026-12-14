import { describe, expect, it } from 'vitest'
import { buildMealPlan, proteinPerMeal } from './meals'
import { calculateTargets, mifflinStJeor, referenceWeightKg, type NutritionInput } from './targets'

const base: NutritionInput = {
  sex: 'female',
  age: 30,
  height_cm: 165,
  weight_kg: 65,
  activity_level: 'moderately_active',
  goal: 'maintenance',
}

describe('mifflinStJeor', () => {
  it('matches the published equation', () => {
    // 10*65 + 6.25*165 - 5*30 - 161 = 1370.25
    expect(mifflinStJeor('female', 65, 165, 30)).toBeCloseTo(1370.25)
    // 10*80 + 6.25*180 - 5*35 + 5 = 1755
    expect(mifflinStJeor('male', 80, 180, 35)).toBeCloseTo(1755)
  })
})

describe('referenceWeightKg', () => {
  it('uses actual weight up to a BMI of 30, then the weight at BMI 27.5', () => {
    expect(referenceWeightKg(65, 165)).toBe(65)
    expect(referenceWeightKg(110, 165)).toBeCloseTo(27.5 * 1.65 * 1.65)
  })
})

describe('calculateTargets', () => {
  it('sets maintenance from BMR × activity', () => {
    const t = calculateTargets(base)
    expect(t.bmr_kcal).toBe(1370)
    // 1370.25 × 1.55 = 2123.9
    expect(t.maintenance_kcal).toBe(2120)
    expect(t.calories).toBe(2120)
  })

  it('macros add back up to the calorie target within rounding', () => {
    for (const goal of ['fat_loss', 'hypertrophy', 'strength', 'endurance', 'maintenance'] as const) {
      const t = calculateTargets({ ...base, goal })
      const fromMacros = t.protein_g * 4 + t.carbs_g * 4 + t.fats_g * 9
      expect(Math.abs(fromMacros - t.calories), goal).toBeLessThanOrEqual(25)
    }
  })

  it('puts fat loss about 20% under maintenance with protein at 2.2 g/kg', () => {
    const t = calculateTargets({ ...base, goal: 'fat_loss' })
    expect(t.calories).toBe(1700) // 2123.9 × 0.8 = 1699
    expect(t.protein_g).toBe(145) // 65 × 2.2 = 143 → 145
  })

  it('caps the deficit at 750 kcal for large maintenance needs', () => {
    const t = calculateTargets({ ...base, sex: 'male', weight_kg: 120, height_cm: 195, activity_level: 'athlete', goal: 'fat_loss' })
    expect(t.maintenance_kcal - t.calories).toBeLessThanOrEqual(760)
  })

  it('never goes below the calorie floor, and says so', () => {
    const t = calculateTargets({ ...base, weight_kg: 45, height_cm: 150, age: 60, activity_level: 'sedentary', goal: 'fat_loss' })
    expect(t.calories).toBe(1200)
    expect(t.floored).toBe(true)
  })

  it('adds a modest surplus for muscle gain', () => {
    const t = calculateTargets({ ...base, goal: 'hypertrophy' })
    expect(t.calories - t.maintenance_kcal).toBeGreaterThan(150)
    expect(t.calories - t.maintenance_kcal).toBeLessThanOrEqual(400)
    expect(t.protein_g).toBe(130)
  })

  it('keeps fat at least 0.6 g/kg', () => {
    const t = calculateTargets({ ...base, weight_kg: 100, height_cm: 190, sex: 'male', goal: 'fat_loss', activity_level: 'sedentary' })
    expect(t.fats_g).toBeGreaterThanOrEqual(60)
  })

  it('sets fiber at 14 g per 1,000 kcal', () => {
    expect(calculateTargets(base).fiber_g).toBe(30) // 2120 / 1000 × 14 = 29.7
  })
})

describe('buildMealPlan', () => {
  it('sizes each example meal close to its share of the targets', () => {
    for (const goal of ['fat_loss', 'hypertrophy', 'maintenance'] as const) {
      const t = calculateTargets({ ...base, goal })
      for (const meal of buildMealPlan(t)) {
        expect(Math.abs(meal.actual.protein - meal.target.protein), `${goal} ${meal.name} protein`).toBeLessThanOrEqual(5)
        expect(Math.abs(meal.actual.carbs - meal.target.carbs), `${goal} ${meal.name} carbs`).toBeLessThanOrEqual(8)
        expect(Math.abs(meal.actual.fat - meal.target.fat), `${goal} ${meal.name} fat`).toBeLessThanOrEqual(5)
        expect(meal.portions.every((p) => p.grams > 0 && p.grams % 5 === 0)).toBe(true)
      }
    }
  })

  it('splits the whole day across the meals', () => {
    const t = calculateTargets(base)
    const protein = buildMealPlan(t).reduce((sum, m) => sum + m.target.protein, 0)
    expect(Math.abs(protein - t.protein_g)).toBeLessThanOrEqual(2)
  })
})

describe('proteinPerMeal', () => {
  it('is about 0.4 g/kg rounded to 5 g', () => {
    expect(proteinPerMeal(65)).toBe(25)
    expect(proteinPerMeal(90)).toBe(35)
  })
})
