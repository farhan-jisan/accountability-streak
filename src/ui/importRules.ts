import type { ImportItem } from '../logic/importer'
import { isDay } from '../logic/dates'
import type { Day } from '../types'

/** The type can't be edited here, so these stay whatever else changes. */
const isFixed = (problem: string) => problem.startsWith('The type is') || problem.startsWith("This entry isn't")

/** The importer's rules applied to an edited item, plus the length limits saving enforces. */
export function recheck(item: ImportItem, today: Day): string[] {
  const { type, title, date, weekdays } = item
  const problems = item.problems.filter(isFixed)
  if (!title.trim()) problems.push('The title is missing.')
  if (date) {
    if (!isDay(date)) problems.push("The date isn't a real YYYY-MM-DD date.")
    else if (date < today) problems.push('The date is in the past.')
  } else if (type === 'exam' || type === 'task') problems.push('The date is missing.')
  if ((type === 'class' || type === 'practice') && weekdays.length === 0) problems.push('No weekdays are chosen.')
  return [...problems, ...tooLong(item)]
}

export function tooLong({ type, title, amount, category, topics }: ImportItem): string[] {
  const problems: string[] = []
  if (title.length > (type === 'class' || type === 'practice' ? 150 : 200)) problems.push('The title is too long.')
  if (amount.length > 40 && type === 'practice') problems.push('The amount is too long.')
  if (category.length > 100) problems.push('The category is too long.')
  if (type === 'exam' && (topics.length > 100 || topics.some((t) => title.length + t.length > 196)))
    problems.push('There are too many topics, or one is too long.')
  return problems
}
