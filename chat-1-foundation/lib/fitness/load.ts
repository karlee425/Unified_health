import type { Equipment, UnitPreference } from '@/lib/onboarding/options'
import { kgToLb, lbToKg } from '@/lib/units'

/**
 * Weights are stored in kg and shown in the user's unit, rounded to a step
 * you can actually load, so converted numbers never show odd decimals.
 */

/** Smallest realistic jump per equipment type, in the display unit. */
export const LOAD_STEP: Record<UnitPreference, Record<Equipment, number>> = {
  imperial: { barbell: 5, dumbbell: 2.5, cable: 5, machine: 5, kettlebell: 5, bodyweight: 5 },
  metric: { barbell: 2.5, dumbbell: 1, cable: 2.5, machine: 2.5, kettlebell: 4, bodyweight: 2.5 },
}

export const unitLabel = (unit: UnitPreference) => (unit === 'imperial' ? 'lb' : 'kg')

export function roundToStep(value: number, step: number): number {
  const rounded = Math.round(value / step) * step
  // Trim float noise such as 102.50000000001.
  return Math.round(rounded * 100) / 100
}

/** kg from the database to the number shown on screen. */
export function toDisplay(kg: number, unit: UnitPreference, equipment: Equipment): number {
  const value = unit === 'imperial' ? kgToLb(kg) : kg
  return roundToStep(value, LOAD_STEP[unit][equipment])
}

/** A number typed on screen to kg for storage (numeric(6,2)). */
export function fromDisplay(value: number, unit: UnitPreference): number {
  const kg = unit === 'imperial' ? lbToKg(value) : value
  return Math.round(kg * 100) / 100
}

export function formatLoad(value: number | null, unit: UnitPreference): string {
  if (value === null) return 'Bodyweight'
  return `${Number.isInteger(value) ? value : value.toFixed(value * 10 === Math.round(value * 10) ? 1 : 2)} ${unitLabel(unit)}`
}
