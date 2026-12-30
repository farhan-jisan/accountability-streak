import type { Day } from '../types'

const DAY_MS = 86_400_000
const pad = (n: number) => String(n).padStart(2, '0')
// UTC has no daylight saving, so every step is exactly one day.
const utc = (d: Day) => Date.parse(`${d}T00:00:00Z`)
const fromUtc = (ms: number): Day => new Date(ms).toISOString().slice(0, 10)

export const today = (now: Date = new Date()): Day =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

export const addDays = (d: Day, n: number): Day => fromUtc(utc(d) + n * DAY_MS)

/** b - a, in days. */
export const diffDays = (a: Day, b: Day): number => (utc(b) - utc(a)) / DAY_MS

/** 0 is Monday. */
export const weekday = (d: Day): number => (new Date(utc(d)).getUTCDay() + 6) % 7

export const weekStart = (d: Day): Day => addDays(d, -weekday(d))

export function isDay(s: unknown): s is Day {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const ms = utc(s)
  return !Number.isNaN(ms) && fromUtc(ms) === s
}
