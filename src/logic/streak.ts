import type { Day, Task } from '../types'
import { addDays } from './dates'

const onTime = (t: Task) => t.status === 'done' && t.doneOn !== null && t.doneOn <= t.originalDue

export function advanceStreak(
  prev: { streak: number; through: Day | null },
  tasks: Task[],
  today: Day,
): { streak: number; through: Day; shown: number } {
  const byDay = new Map<Day, Task[]>()
  for (const t of tasks) {
    if (t.status === 'skipped') continue
    byDay.set(t.originalDue, [...(byDay.get(t.originalDue) ?? []), t])
  }

  const yesterday = addDays(today, -1)
  const first = prev.through ? addDays(prev.through, 1) : ([...byDay.keys()].sort()[0] ?? today)
  let streak = prev.streak
  for (let day = first; day <= yesterday; day = addDays(day, 1)) {
    const list = byDay.get(day)
    if (list) streak = list.every(onTime) ? streak + 1 : 0
  }

  const through = prev.through && prev.through > yesterday ? prev.through : yesterday
  const todays = byDay.get(today)
  const finished = through < today && todays !== undefined && todays.every((t) => t.status === 'done')
  return { streak, through, shown: finished ? streak + 1 : streak }
}
