import { describe, expect, it } from 'vitest'
import type { Exam } from '../types'
import { spreadExam } from './exams'

const today = '2026-12-29'
const exam = (date: string, n: number): Exam => ({
  id: 'e1', uid: 'u', subject: 'Math', date, topics: Array.from({ length: n }, (_, i) => `T${i}`),
})
const topicDays = (date: string, n: number) =>
  spreadExam(exam(date, n), today).tasks.filter((t) => t.kind === 'exam').map((t) => t.originalDue)

describe('spreadExam', () => {
  it('uses the 7 days up to two days before an exam 8 days out', () => {
    expect(topicDays('2027-01-06', 7)).toEqual([
      '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04',
    ])
    expect(topicDays('2027-01-06', 6)).toEqual([
      '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ])
    const { tasks, tight } = spreadExam(exam('2027-01-06', 6), today)
    expect(tight).toBe(false)
    expect(tasks.filter((t) => t.kind === 'revision')).toEqual([
      {
        id: 'rev_e1_2027-01-05', title: 'Revise Math', kind: 'revision', originalDue: '2027-01-05',
        planDate: '2027-01-05', status: 'open', doneOn: null, sourceId: 'e1', goalId: null,
      },
    ])
    expect(tasks[0]).toMatchObject({ id: 'exam_e1_0', title: 'Math: T0', sourceId: 'e1', planDate: today })
  })
  it('doubles up when topics outnumber days', () => {
    const days = topicDays('2027-01-02', 10)
    const count = (d: string) => days.filter((x) => x === d).length
    expect(['2026-12-29', '2026-12-30', '2026-12-31'].map(count)).toEqual([4, 3, 3])
  })
  it('is tight for an exam tomorrow', () => {
    const { tasks, tight } = spreadExam(exam('2026-12-30', 3), today)
    expect(tight).toBe(true)
    expect(tasks.map((t) => t.originalDue)).toEqual([today, today, today, today])
    expect(tasks[3].id).toBe('rev_e1_2026-12-29')
  })
  it('has no revision for an exam today', () => {
    const { tasks, tight } = spreadExam(exam(today, 2), today)
    expect(tight).toBe(true)
    expect(tasks.map((t) => [t.kind, t.originalDue])).toEqual([['exam', today], ['exam', today]])
  })
  it('throws for a past exam', () => {
    expect(() => spreadExam(exam('2026-12-28', 2), today)).toThrow('passed')
  })
  it('keeps original topic indexes when skipping', () => {
    const { tasks } = spreadExam(exam('2027-01-06', 4), today, ['T0', 'T2'])
    expect(tasks.map((t) => t.id)).toEqual(['exam_e1_1', 'exam_e1_3', 'rev_e1_2027-01-05'])
  })
})
