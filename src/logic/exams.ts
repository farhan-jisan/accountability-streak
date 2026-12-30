import type { Day, Exam, Kind, NewTask } from '../types'
import { addDays, diffDays } from './dates'

export function spreadExam(exam: Exam, today: Day, skipTopics: string[] = []): { tasks: NewTask[]; tight: boolean } {
  if (exam.date < today) throw new Error('The exam date has passed.')

  const tight = addDays(exam.date, -2) < today
  let last = addDays(exam.date, tight ? -1 : -2)
  if (last < today) last = today
  const days = diffDays(today, last) + 1

  const task = (id: string, title: string, kind: Kind, day: Day): NewTask => ({
    id, title: title.slice(0, 200), kind, originalDue: day, planDate: day, status: 'open', doneOn: null, sourceId: exam.id, goalId: null,
  })

  // Indexes are taken before filtering so a topic keeps its ID when others are skipped.
  const topics = exam.topics.map((name, index) => ({ name, index })).filter((t) => !skipTopics.includes(t.name))
  const tasks = topics.map(({ name, index }, i) =>
    task(`exam_${exam.id}_${index}`, `${exam.subject}: ${name}`, 'exam', addDays(today, Math.floor((i * days) / topics.length))),
  )

  const dayBefore = addDays(exam.date, -1)
  if (dayBefore >= today) {
    tasks.push(task(`rev_${exam.id}_${dayBefore}`, `Revise ${exam.subject}`, 'revision', dayBefore))
  }
  return { tasks, tight }
}
