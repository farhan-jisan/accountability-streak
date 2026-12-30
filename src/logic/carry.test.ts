import { describe, expect, it } from 'vitest'
import type { Exam, Task } from '../types'
import { examsToClose, isOwed, planRecovery, todayList } from './carry'
import { addDays } from './dates'

const today = '2026-12-29'
const task = (id: string, daysAgo: number, extra: Partial<Task> = {}): Task => {
  const day = addDays(today, -daysAgo)
  return {
    id, uid: 'u', title: id, kind: 'oneoff', originalDue: day, planDate: day, status: 'open', doneOn: null,
    sourceId: null, goalId: null, ...extra,
  }
}
const owed = (n: number) => Array.from({ length: n }, (_, i) => task(`t${i}`, n - i))
const exam = (date: string): Exam => ({ id: 'e1', uid: 'u', subject: 'Math', date, topics: ['a'] })
const examTask = (id: string, daysAgo: number) => task(id, daysAgo, { kind: 'exam', sourceId: 'e1' })
const apply = (tasks: Task[], moves: { id: string; planDate: string }[]) =>
  tasks.map((t) => ({ ...t, planDate: moves.find((m) => m.id === t.id)?.planDate ?? t.planDate }))

describe('isOwed', () => {
  it('is open and overdue', () => {
    expect(isOwed(task('a', 1), today)).toBe(true)
    expect(isOwed(task('a', 0), today)).toBe(false)
    expect(isOwed(task('a', 1, { status: 'done' }), today)).toBe(false)
  })
})

describe('examsToClose', () => {
  it('returns open exam and revision task IDs once the exam day arrives', () => {
    const tasks = [
      examTask('topic', 1),
      task('rev', 1, { kind: 'revision', sourceId: 'e1' }),
      task('done', 2, { kind: 'exam', sourceId: 'e1', status: 'done' }),
      task('other', 1),
    ]
    expect(examsToClose(tasks, [exam(today)], today)).toEqual(['topic', 'rev'])
    expect(examsToClose(tasks, [exam('2026-12-30')], today)).toEqual([])
  })
})

describe('planRecovery', () => {
  it('does not start at 4 owed', () => {
    expect(planRecovery(owed(4), [], today, null)).toEqual({ since: null, moves: [], skips: [] })
  })
  it('starts at 5 owed with 2, 2, 1', () => {
    expect(planRecovery(owed(5), [], today, null)).toEqual({
      since: today,
      skips: [],
      moves: [
        { id: 't0', planDate: '2026-12-29' }, { id: 't1', planDate: '2026-12-29' },
        { id: 't2', planDate: '2026-12-30' }, { id: 't3', planDate: '2026-12-30' },
        { id: 't4', planDate: '2026-12-31' },
      ],
    })
  })
  it('moves 12 tasks from 10 unopened days once', () => {
    const tasks = Array.from({ length: 12 }, (_, i) => task(`t${i}`, 10 - (i % 10)))
    const first = planRecovery(tasks, [], today, null)
    expect(first.moves).toHaveLength(12)
    expect(new Set(first.moves.map((m) => m.id)).size).toBe(12)
    const perDay = [0, 1, 2, 3, 4, 5].map((n) => first.moves.filter((m) => m.planDate === addDays(today, n)).length)
    expect(perDay).toEqual([2, 2, 2, 2, 2, 2])
    expect(planRecovery(apply(tasks, first.moves), [], today, first.since)).toEqual({ since: today, moves: [], skips: [] })
  })
  it('keeps slots already planned and fills around them', () => {
    const tasks = [task('a', 3, { planDate: today }), task('b', 2, { planDate: today }), task('c', 1)]
    expect(planRecovery(tasks, [], today, '2026-12-28').moves).toEqual([{ id: 'c', planDate: '2026-12-30' }])
  })
  it('stays recovering at 3 and ends at 2', () => {
    expect(planRecovery(owed(3), [], today, '2026-12-20').since).toBe('2026-12-20')
    expect(planRecovery(owed(2), [], today, '2026-12-20')).toEqual({ since: null, moves: [], skips: [] })
  })
  it('never moves exam work past the day before the exam', () => {
    const tasks = [...owed(5).map((t) => ({ ...t, originalDue: addDays(t.originalDue, -10) })), examTask('x', 1)]
    expect(planRecovery(tasks, [exam('2026-12-31')], today, null).moves.at(-1)).toEqual({ id: 'x', planDate: '2026-12-30' })
    const late = tasks.map((t) => (t.id === 'x' ? { ...t, planDate: '2027-01-05' } : t))
    expect(planRecovery(late, [exam('2026-12-31')], today, today).moves.at(-1)).toEqual({ id: 'x', planDate: '2026-12-30' })
  })
  it('does not count tasks about to be closed', () => {
    const tasks = [...owed(4), examTask('x', 1)]
    expect(planRecovery(tasks, [exam(today)], today, null).since).toBeNull()
  })
  it('skips only practice from the recovery period', () => {
    const tasks = [
      ...owed(5),
      task('oldPractice', 8, { kind: 'practice' }),
      task('practice', 0, { kind: 'practice' }),
      task('lecture', 0, { kind: 'lecture' }),
      task('future', -1, { kind: 'practice' }),
    ]
    const plan = planRecovery(tasks, [], today, null)
    expect(plan.skips).toEqual(['practice'])
    expect(plan.moves.map((m) => m.id)).toContain('oldPractice')
  })
  it('does not count paused practice as owed and keeps it paused when ending', () => {
    const tasks = [...owed(2), ...[1, 2, 3].map((n) => task(`p${n}`, n, { kind: 'practice' })), task('p0', 0, { kind: 'practice' })]
    expect(planRecovery(tasks, [], today, '2026-12-26')).toEqual({ since: null, moves: [], skips: ['p1', 'p2', 'p3'] })
  })
})

describe('todayList', () => {
  const tasks = [
    task('new', 1, { planDate: today }),
    task('old', 3, { planDate: '2026-12-30' }),
    task('one', 0),
    task('practice', 0, { kind: 'practice' }),
    task('lecture', 0, { kind: 'lecture' }),
    task('revision', 0, { kind: 'revision' }),
    task('exam', 0, { kind: 'exam' }),
    task('doneNow', 1, { status: 'done', doneOn: today }),
    task('doneBefore', 2, { status: 'done', doneOn: '2026-12-28' }),
    task('tomorrow', -1),
  ]
  const ids = (list: Task[]) => list.map((t) => t.id)

  it('splits and orders while recovering', () => {
    const list = todayList(tasks, today, true)
    expect(ids(list.owed)).toEqual(['new'])
    expect(ids(list.later)).toEqual(['old'])
    expect(ids(list.due)).toEqual(['exam', 'revision', 'lecture', 'practice', 'one'])
    expect(ids(list.done)).toEqual(['doneNow'])
  })
  it('shows all owed, oldest first, otherwise', () => {
    const list = todayList(tasks, today, false)
    expect(ids(list.owed)).toEqual(['old', 'new'])
    expect(list.later).toEqual([])
  })
})
