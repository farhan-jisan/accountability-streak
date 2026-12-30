import { describe, expect, it } from 'vitest'
import type { Task } from '../types'
import { advanceStreak } from './streak'

const today = '2026-12-29'
const task = (day: string, extra: Partial<Task> = {}): Task => ({
  id: day, uid: 'u', title: 't', kind: 'oneoff', originalDue: day, planDate: day, status: 'done', doneOn: day,
  sourceId: null, goalId: null, ...extra,
})
const none = { streak: 0, through: null }

describe('advanceStreak', () => {
  it('counts full days', () => {
    const tasks = [task('2026-12-26'), task('2026-12-27'), task('2026-12-28')]
    expect(advanceStreak(none, tasks, today)).toEqual({ streak: 3, through: '2026-12-28', shown: 3 })
  })
  it('resets on late or unfinished work', () => {
    const late = [task('2026-12-26'), task('2026-12-27', { doneOn: '2026-12-28' }), task('2026-12-28')]
    expect(advanceStreak({ streak: 5, through: '2026-12-25' }, late, today).streak).toBe(1)
    const open = [task('2026-12-28', { status: 'open', doneOn: null })]
    expect(advanceStreak({ streak: 5, through: '2026-12-27' }, open, today).streak).toBe(0)
  })
  it('ignores empty and all-skipped days', () => {
    const tasks = [task('2026-12-27', { status: 'skipped', doneOn: null })]
    expect(advanceStreak({ streak: 4, through: '2026-12-20' }, tasks, today)).toEqual({
      streak: 4, through: '2026-12-28', shown: 4,
    })
    expect(advanceStreak(none, [], today)).toEqual({ streak: 0, through: '2026-12-28', shown: 0 })
  })
  it('adds today only when finished', () => {
    const prev = { streak: 2, through: '2026-12-28' }
    expect(advanceStreak(prev, [task(today)], today).shown).toBe(3)
    expect(advanceStreak(prev, [task(today), task(today, { status: 'open', doneOn: null })], today).shown).toBe(2)
  })
  it('does not double count', () => {
    const tasks = [task('2026-12-28'), task(today)]
    const first = advanceStreak(none, tasks, today)
    expect(first).toEqual({ streak: 1, through: '2026-12-28', shown: 2 })
    expect(advanceStreak(first, tasks, today)).toEqual(first)
  })
})
