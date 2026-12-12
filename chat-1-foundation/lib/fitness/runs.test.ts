import { describe, expect, it } from 'vitest'
import { formatDuration, formatPace, fromKm, parseDuration, toKm } from './runs'

describe('parseDuration', () => {
  it('reads minutes, m:ss and h:mm:ss', () => {
    expect(parseDuration('45')).toBe(2700)
    expect(parseDuration('45:30')).toBe(2730)
    expect(parseDuration('1:05:30')).toBe(3930)
  })
  it('rejects nonsense', () => {
    expect(parseDuration('')).toBeNull()
    expect(parseDuration('4:75')).toBeNull()
    expect(parseDuration('abc')).toBeNull()
    expect(parseDuration('0')).toBeNull()
  })
})

describe('pace and units', () => {
  it('works out pace per mile and per km', () => {
    // 5 miles in 50:00 is 10:00 per mile.
    expect(formatPace(3000, toKm(5, 'imperial'), 'imperial')).toBe('10:00 /mi')
    expect(formatPace(1500, 5, 'metric')).toBe('5:00 /km')
  })
  it('round-trips miles', () => {
    expect(fromKm(toKm(6.2, 'imperial'), 'imperial')).toBe(6.2)
  })
  it('formats durations', () => {
    expect(formatDuration(2730)).toBe('45:30')
    expect(formatDuration(3930)).toBe('1:05:30')
  })
})
