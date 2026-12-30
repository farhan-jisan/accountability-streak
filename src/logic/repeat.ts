import type { Day, NewTask, Repeat } from '../types'
import { addDays, weekday } from './dates'

export function generateRepeats(r: Repeat, today: Day, horizon = 28): { tasks: NewTask[]; generatedThrough: Day } {
  const end = addDays(today, horizon - 1)
  const next = r.generatedThrough ? addDays(r.generatedThrough, 1) : today
  const title =
    r.type === 'class' ? `Review today's ${r.title} lecture` : r.amount ? `${r.title}: ${r.amount}` : r.title

  const tasks: NewTask[] = []
  for (let day = next > today ? next : today; day <= end; day = addDays(day, 1)) {
    if (!r.weekdays.includes(weekday(day))) continue
    if (r.pausedUntil && day <= r.pausedUntil) continue
    tasks.push({
      id: `rep_${r.id}_${day}`,
      title,
      kind: r.type === 'class' ? 'lecture' : 'practice',
      originalDue: day,
      planDate: day,
      status: 'open',
      doneOn: null,
      sourceId: r.id,
      goalId: null,
    })
  }
  // Never move backwards, e.g. after the device clock or time zone changes.
  const generatedThrough = r.generatedThrough && r.generatedThrough > end ? r.generatedThrough : end
  return { tasks, generatedThrough }
}
