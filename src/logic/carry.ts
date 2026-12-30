import type { Day, Exam, Kind, Task } from '../types'
import { addDays } from './dates'

const START_AT = 5
const END_AT = 2
const PER_DAY = 2
const KIND_ORDER: Kind[] = ['exam', 'revision', 'lecture', 'practice', 'oneoff']

const isExamWork = (t: Task) => t.kind === 'exam' || t.kind === 'revision'
const oldest = (a: Task, b: Task) => a.originalDue.localeCompare(b.originalDue) || a.id.localeCompare(b.id)
const byKind = (a: Task, b: Task) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || oldest(a, b)

export const isOwed = (t: Task, today: Day): boolean => t.status === 'open' && t.originalDue < today

/** IDs of the open exam and revision tasks whose exam has arrived. */
export function examsToClose(tasks: Task[], exams: Exam[], today: Day): string[] {
  const over = new Set(exams.filter((e) => e.date <= today).map((e) => e.id))
  return tasks
    .filter((t) => t.status === 'open' && isExamWork(t) && t.sourceId !== null && over.has(t.sourceId))
    .map((t) => t.id)
}

export function planRecovery(
  tasks: Task[],
  exams: Exam[],
  today: Day,
  since: Day | null,
): { since: Day | null; moves: { id: string; planDate: Day }[]; skips: string[] } {
  const closing = new Set(examsToClose(tasks, exams, today))
  const open = tasks.filter((t) => t.status === 'open' && !closing.has(t.id))
  const paused = (t: Task, from: Day) => t.kind === 'practice' && t.originalDue >= from && t.originalDue <= today
  const owed = open.filter((t) => isOwed(t, today) && !(since && paused(t, since))).sort(oldest)

  const recovering = since ? owed.length > END_AT : owed.length >= START_AT
  if (!recovering) {
    // Practice that piled up during recovery stays paused; today's is live again.
    const skips = since ? open.filter((t) => paused(t, since) && t.originalDue < today).map((t) => t.id) : []
    return { since: null, moves: [], skips }
  }

  const start = since ?? today
  const skips = open.filter((t) => paused(t, start)).map((t) => t.id)
  const skipped = new Set(skips)

  const lastDay = (t: Task) => {
    const exam = isExamWork(t) ? exams.find((e) => e.id === t.sourceId) : undefined
    return exam ? addDays(exam.date, -1) : null
  }
  const used = new Map<Day, number>()
  const take = (day: Day) => used.set(day, (used.get(day) ?? 0) + 1)

  const toPlace: Task[] = []
  for (const t of owed.filter((t) => !skipped.has(t.id))) {
    const last = lastDay(t)
    if (t.planDate >= today && (!last || t.planDate <= last)) take(t.planDate)
    else toPlace.push(t)
  }

  const moves = toPlace.map((t) => {
    let day = today
    while ((used.get(day) ?? 0) >= PER_DAY) day = addDays(day, 1)
    const last = lastDay(t)
    if (last && day > last) day = last
    take(day)
    return { id: t.id, planDate: day }
  })
  return { since: start, moves, skips }
}

export function todayList(
  tasks: Task[],
  today: Day,
  recovering: boolean,
): { owed: Task[]; later: Task[]; due: Task[]; done: Task[] } {
  const owed = tasks.filter((t) => isOwed(t, today)).sort(oldest)
  const isLater = (t: Task) => recovering && t.planDate > today
  return {
    owed: owed.filter((t) => !isLater(t)),
    later: owed.filter(isLater),
    due: tasks.filter((t) => t.status === 'open' && t.originalDue === today).sort(byKind),
    done: tasks.filter((t) => t.status === 'done' && t.doneOn === today).sort(byKind),
  }
}
