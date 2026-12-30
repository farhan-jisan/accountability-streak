import { describe, expect, it } from 'vitest'
import type { Repeat } from '../types'
import { generateRepeats } from './repeat'

const monday = '2026-12-28'
const repeat: Repeat = {
  id: 'r1', uid: 'u', type: 'class', title: 'Physics', amount: '', weekdays: [0, 2], pausedUntil: null, generatedThrough: null,
}

describe('generateRepeats', () => {
  it('creates Mon/Wed tasks for 28 days', () => {
    const { tasks, generatedThrough } = generateRepeats(repeat, monday)
    expect(tasks.map((t) => t.originalDue)).toEqual([
      '2026-12-28', '2026-12-30', '2027-01-04', '2027-01-06', '2027-01-11', '2027-01-13', '2027-01-18', '2027-01-20',
    ])
    expect(generatedThrough).toBe('2027-01-24')
    expect(tasks[0]).toEqual({
      id: 'rep_r1_2026-12-28', title: "Review today's Physics lecture", kind: 'lecture', originalDue: monday,
      planDate: monday, status: 'open', doneOn: null, sourceId: 'r1', goalId: null,
    })
  })
  it('adds nothing on a second run and only new days later', () => {
    const { generatedThrough } = generateRepeats(repeat, monday)
    const state = { ...repeat, generatedThrough }
    expect(generateRepeats(state, monday)).toEqual({ tasks: [], generatedThrough })
    expect(generateRepeats(state, '2026-12-29').tasks.map((t) => t.originalDue)).toEqual(['2027-01-25'])
    expect(generateRepeats(state, '2026-12-27').generatedThrough).toBe(generatedThrough)
    expect(generateRepeats(state, '2027-01-04').tasks.map((t) => t.originalDue)).toEqual(['2027-01-25', '2027-01-27'])
  })
  it('does not backfill days missed while unopened', () => {
    const state = { ...repeat, generatedThrough: '2026-11-01' }
    expect(generateRepeats(state, monday).tasks[0].originalDue).toBe(monday)
  })
  it('leaves out paused days', () => {
    const { tasks } = generateRepeats({ ...repeat, pausedUntil: '2027-01-13' }, monday)
    expect(tasks.map((t) => t.originalDue)).toEqual(['2027-01-18', '2027-01-20'])
  })
  it('gives identical IDs from the same state', () => {
    const ids = () => generateRepeats(repeat, monday).tasks.map((t) => t.id)
    expect(ids()).toEqual(ids())
  })
  it('titles practice with and without an amount', () => {
    const practice: Repeat = { ...repeat, type: 'practice', title: 'Coding', amount: '10 problems' }
    expect(generateRepeats(practice, monday).tasks[0]).toMatchObject({ title: 'Coding: 10 problems', kind: 'practice' })
    expect(generateRepeats({ ...practice, amount: '' }, monday).tasks[0].title).toBe('Coding')
  })
})
