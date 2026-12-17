import { describe, expect, it } from 'vitest'
import { normalizeEstimate, type RawMealEstimate } from '@/lib/ai/meal-estimate'
import {
  addDays,
  kcalFromMacros,
  logEntriesSchema,
  pickDate,
  portionsSchema,
  portionsToEntry,
  reconcileCalories,
  remaining,
  suggestTopUps,
  sumMacros,
  targetsAsPortions,
  todayIn,
  weeklyCheck,
  type DayTotal,
} from './logging'

const targets = { calories: 2200, protein_g: 140, carbs_g: 250, fats_g: 70 }

describe('dates', () => {
  it('uses the app time zone, not UTC', () => {
    // 02:00 UTC on Dec 15 is still Dec 14 in New York.
    expect(todayIn('America/New_York', new Date('2026-12-15T02:00:00Z'))).toBe('2026-12-14')
  })
  it('steps across month ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('rejects bad or future dates', () => {
    expect(pickDate('2026-12-20', '2026-12-15')).toBe('2026-12-15')
    expect(pickDate('nope', '2026-12-15')).toBe('2026-12-15')
    expect(pickDate('2026-12-10', '2026-12-15')).toBe('2026-12-10')
    expect(pickDate(undefined, '2026-12-15')).toBe('2026-12-15')
  })
})

describe('totals', () => {
  it('sums rows, including numeric strings from Postgres', () => {
    const t = sumMacros([
      { calories: '100.50', protein_g: '10', carbs_g: 5, fats_g: 2 },
      { calories: 200, protein_g: 20, carbs_g: 10, fats_g: null },
    ])
    expect(t).toEqual({ calories: 300.5, protein_g: 30, carbs_g: 15, fats_g: 2 })
  })
  it('works out what is left', () => {
    expect(remaining(targets, { calories: 1200, protein_g: 100, carbs_g: 150, fats_g: 30 })).toEqual({
      calories: 1000,
      protein_g: 40,
      carbs_g: 100,
      fats_g: 40,
    })
  })
})

describe('reconcileCalories', () => {
  it('keeps close figures', () => {
    const e = { calories: 410, protein_g: 30, carbs_g: 40, fats_g: 14 } // implies 406
    expect(reconcileCalories(e).calories).toBe(410)
  })
  it('replaces calories that contradict the macros', () => {
    const e = { calories: 900, protein_g: 30, carbs_g: 40, fats_g: 14 }
    expect(reconcileCalories(e).calories).toBe(406)
  })
  it('ignores small absolute gaps on small items', () => {
    const e = { calories: 30, protein_g: 0, carbs_g: 2, fats_g: 0 } // black coffee-ish
    expect(reconcileCalories(e).calories).toBe(30)
  })
})

describe('hand portions', () => {
  it('turns portions into a named entry with consistent calories', () => {
    const e = portionsToEntry({ protein: 1, carbs: 2, veg: 1, fats: 0 })
    expect(e.food_name).toBe('Portions: 1 palm protein, 2 cupped hands carbs, 1 fist veg')
    expect(e.protein_g).toBe(24 + 6 + 2)
    expect(e.calories).toBe(Math.round(kcalFromMacros(e)))
  })
  it('needs at least one portion', () => {
    const base = { logged_date: '2026-12-15', meal_slot: 'lunch' }
    expect(portionsSchema.safeParse({ ...base, protein: 0, carbs: 0, veg: 0, fats: 0 }).success).toBe(false)
    expect(portionsSchema.safeParse({ ...base, protein: 1, carbs: 0, veg: 0, fats: 0 }).success).toBe(true)
  })
  it('expresses daily targets as portions that roughly add back up', () => {
    const p = targetsAsPortions(targets)
    const back = portionsToEntry(p)
    expect(p.protein).toBeGreaterThanOrEqual(3.5)
    expect(Math.abs(back.protein_g - targets.protein_g)).toBeLessThan(15)
    expect(Math.abs(back.fats_g - targets.fats_g)).toBeLessThan(10)
    expect(Math.abs(back.calories - targets.calories) / targets.calories).toBeLessThan(0.12)
  })
})

describe('top-ups', () => {
  it('suggests nothing when protein is basically done', () => {
    expect(suggestTopUps({ calories: 500, protein_g: 5, carbs_g: 50, fats_g: 20 })).toEqual([])
  })
  it('suggests protein-dense foods that fit the calories left', () => {
    const picks = suggestTopUps({ calories: 200, protein_g: 30, carbs_g: 20, fats_g: 5 })
    expect(picks.length).toBeGreaterThan(0)
    for (const p of picks) expect(p.calories).toBeLessThanOrEqual(250)
    expect(picks[0]!.protein_g / picks[0]!.calories).toBeGreaterThan(0.15)
  })
  it('still helps when calories are used up but protein is short', () => {
    const picks = suggestTopUps({ calories: -50, protein_g: 25, carbs_g: 0, fats_g: 0 })
    expect(picks.every((p) => p.calories <= 50)).toBe(true)
  })
})

describe('weeklyCheck', () => {
  const day = (date: string, calories: number, protein_g: number): DayTotal => ({
    date,
    calories,
    protein_g,
    carbs_g: 0,
    fats_g: 0,
  })

  it('waits for three logged days and ignores unlogged ones', () => {
    const r = weeklyCheck([day('a', 1500, 90), day('b', 0, 0), day('c', 1500, 90)], targets, 'hypertrophy')
    expect(r.daysLogged).toBe(2)
    expect(r.nudge).toBeNull()
  })
  it('nudges a muscle-gain goal that is under-eating', () => {
    const r = weeklyCheck([day('a', 1600, 130), day('b', 1700, 130), day('c', 1650, 135)], targets, 'hypertrophy')
    expect(r.tone).toBe('gentle')
    expect(r.nudge).toMatch(/under target/)
  })
  it('nudges low protein when calories are fine', () => {
    const r = weeklyCheck([day('a', 2200, 80), day('b', 2150, 90), day('c', 2250, 85)], targets, 'strength')
    expect(r.nudge).toMatch(/Protein/)
  })
  it('says well done when on track', () => {
    const r = weeklyCheck([day('a', 2200, 140), day('b', 2150, 135), day('c', 2250, 145)], targets, 'hypertrophy')
    expect(r.tone).toBe('good')
    expect(r.nudge).toMatch(/on track/)
  })
})

describe('logEntriesSchema', () => {
  it('rejects negative macros and empty names', () => {
    const base = { logged_date: '2026-12-15', meal_slot: 'dinner', entry_method: 'nlp_text' }
    const bad = logEntriesSchema.safeParse({
      ...base,
      entries: [{ food_name: ' ', calories: 100, protein_g: -1, carbs_g: 0, fats_g: 0 }],
    })
    expect(bad.success).toBe(false)
  })
})

describe('normalizeEstimate (guardrail on Claude output)', () => {
  const raw = (over: Partial<RawMealEstimate> = {}): RawMealEstimate => ({
    is_food: true,
    confidence: 'medium',
    note: 'Weighing the rice would sharpen this.',
    items: [
      { name: 'Chicken breast', portion: '5 oz cooked', calories: 230, protein_g: 43, carbs_g: 0, fats_g: 5 },
      { name: 'White rice', portion: '1 cup cooked, assumed', calories: 205, protein_g: 4.3, carbs_g: 44.5, fats_g: 0.4 },
    ],
    ...over,
  })

  it('keeps sane items and folds the portion into the name', () => {
    const r = normalizeEstimate(raw())
    if ('error' in r) throw new Error(r.error)
    expect(r.entries).toHaveLength(2)
    expect(r.entries[1]!.food_name).toBe('White rice, 1 cup cooked, assumed')
    expect(r.confidence).toBe(0.6)
  })
  it('drops negative or absurd items and fixes contradictory calories', () => {
    const r = normalizeEstimate(
      raw({
        items: [
          { name: 'Bad', portion: '', calories: -10, protein_g: 1, carbs_g: 1, fats_g: 1 },
          { name: 'Huge', portion: '', calories: 99999, protein_g: 1, carbs_g: 1, fats_g: 1 },
          { name: 'Pasta', portion: '2 cups', calories: 1200, protein_g: 16, carbs_g: 86, fats_g: 2.6 },
        ],
      })
    )
    if ('error' in r) throw new Error(r.error)
    expect(r.entries.map((e) => e.food_name)).toEqual(['Pasta, 2 cups'])
    expect(r.entries[0]!.calories).toBe(Math.round(16 * 4 + 86 * 4 + 2.6 * 9))
  })
  it('turns non-food into a friendly error', () => {
    expect(normalizeEstimate(raw({ is_food: false, items: [] }))).toHaveProperty('error')
  })
})
