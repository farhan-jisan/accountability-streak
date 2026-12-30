import { addDays, diffDays } from '../logic/dates'
import type { Day } from '../types'

const asDate = (day: Day) => new Date(`${day}T00:00:00Z`)
const show = (day: Day, options: Intl.DateTimeFormatOptions) =>
  asDate(day).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })

export const shortDay = (day: Day) => show(day, { weekday: 'short', day: 'numeric', month: 'short' })
export const weekdayLetter = (day: Day) => show(day, { weekday: 'narrow' })
export const dayNumber = (day: Day) => show(day, { day: 'numeric' })
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function relativeDay(day: Day, today: Day) {
  if (day === today) return 'today'
  if (day === addDays(today, 1)) return 'tomorrow'
  if (day === addDays(today, -1)) return 'yesterday'
  return shortDay(day)
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
export const lateText = (due: Day, today: Day) => `${plural(diffDays(due, today), 'day')} late`

export function countdown(date: Day, today: Day) {
  const n = diffDays(today, date)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  return `in ${n} days`
}
