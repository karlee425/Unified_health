import { describe, expect, it } from 'vitest'
import { formatLoad, fromDisplay, roundToStep, toDisplay } from './load'

describe('load display', () => {
  it('round-trips pounds without odd decimals', () => {
    for (const lb of [45, 95, 135, 137.5, 225, 315]) {
      const kg = fromDisplay(lb, 'imperial')
      expect(toDisplay(kg, 'imperial', 'dumbbell')).toBe(lb)
    }
  })

  it('rounds to the equipment step', () => {
    expect(toDisplay(61.2, 'imperial', 'barbell')).toBe(135)
    expect(toDisplay(61.2, 'metric', 'barbell')).toBe(60)
    expect(toDisplay(13.4, 'metric', 'dumbbell')).toBe(13)
    expect(roundToStep(102.4, 2.5)).toBe(102.5)
  })

  it('formats loads', () => {
    expect(formatLoad(135, 'imperial')).toBe('135 lb')
    expect(formatLoad(22.5, 'metric')).toBe('22.5 kg')
    expect(formatLoad(null, 'metric')).toBe('Bodyweight')
  })
})
