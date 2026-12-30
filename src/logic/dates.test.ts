import { describe, expect, it } from 'vitest'
import { addDays, diffDays, isDay, today, weekday, weekStart } from './dates'

describe('dates', () => {
  it('formats the local day', () => {
    expect(today(new Date(2027, 0, 3, 23, 59))).toBe('2027-01-03')
    expect(today(new Date(2027, 0, 4, 0, 0))).toBe('2027-01-04')
  })
  it('crosses year and leap day boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  })
  it('never skips or repeats a day', () => {
    const days = ['2026-12-29']
    for (let i = 0; i < 400; i++) days.push(addDays(days[i], 1))
    expect(new Set(days).size).toBe(401)
    for (let i = 1; i < days.length; i++) expect(diffDays(days[i - 1], days[i])).toBe(1)
  })
  it('counts weeks from Monday', () => {
    expect(weekday('2026-12-28')).toBe(0)
    expect(weekday('2027-01-03')).toBe(6)
    expect(weekStart('2027-01-03')).toBe('2026-12-28')
  })
  it('rejects impossible days', () => {
    expect(isDay('2026-02-30')).toBe(false)
    expect(isDay('2026-13-01')).toBe(false)
    expect(isDay('2026-1-1')).toBe(false)
    expect(isDay(20260101)).toBe(false)
    expect(isDay('2028-02-29')).toBe(true)
  })
})
