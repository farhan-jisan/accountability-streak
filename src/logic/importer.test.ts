import { describe, expect, it } from 'vitest'
import { buildPrompt, parseImport, type ImportItem } from './importer'

const today = '2026-12-29'
const none = { titles: [] }
const wrap = (items: unknown[]) => JSON.stringify({ accountability: 1, items })
function items(text: string, titles: string[] = []): ImportItem[] {
  const result = parseImport(text, today, { titles })
  if (!result.ok) throw new Error(result.error)
  return result.items
}

describe('parseImport', () => {
  it('reads fenced JSON with chat around it', () => {
    const json = wrap([{ type: 'exam', title: ' Math ', date: '2027-01-10', topics: ['Sets {a}', 'Logic'] }])
    const text = `Sure! {not json} Here "is" it:\n\`\`\`json\n${json}\n\`\`\`\nGood luck {`
    expect(items(text)).toEqual([
      {
        key: 'item-0', type: 'exam', title: 'Math', date: '2027-01-10', topics: ['Sets {a}', 'Logic'],
        weekdays: [], amount: '', category: '', problems: [], duplicate: false,
      },
    ])
  })
  it('takes the last plan', () => {
    const text = `${wrap([{ type: 'weekly', title: 'first' }])}\n${wrap([{ type: 'weekly', title: 'second' }])}\n{"a": 1}`
    expect(items(text).map((i) => i.title)).toEqual(['second'])
  })
  it('points a plain summary to the prompt', () => {
    const result = parseImport('My exam is next week on sets and logic.', today, none)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.error).toContain('prompt')
  })
  it('flags bad dates, missing titles and unknown weekdays', () => {
    const [exam, task, cls, past] = items(
      wrap([
        { type: 'exam', title: 'Math', date: '2027-02-30' },
        { type: 'task', date: '2027-01-01' },
        { type: 'class', title: 'Art', weekdays: ['Mon', 'Funday'] },
        { type: 'exam', title: 'Old', date: '2026-12-01' },
      ]),
    )
    expect(exam.date).toBeNull()
    expect(exam.problems).toEqual(["The date isn't a real YYYY-MM-DD date."])
    expect(task.problems).toEqual(['The title is missing.'])
    expect(cls.weekdays).toEqual([0])
    expect(cls.problems).toEqual(['"Funday" isn\'t a weekday.'])
    expect(past.problems).toEqual(['The date is in the past.'])
  })
  it('flags unknown types and ignores unknown fields', () => {
    const [item] = items(wrap([{ type: 'quiz', title: 'x', date: '2027-01-01', room: 4 }]))
    expect(item.type).toBe('task')
    expect(item.problems).toEqual([
      "The type is missing or isn't one the app knows.",
    ])
  })
  it('flags duplicates by trimmed lowercase title', () => {
    const [a, b] = items(wrap([{ type: 'weekly', title: 'Read ' }, { type: 'weekly', title: 'Write' }]), [' read'])
    expect([a.duplicate, b.duplicate]).toEqual([true, false])
  })
  it('survives null items and wrong field types', () => {
    const [nothing, wrong] = items(
      wrap([null, { type: 5, title: {}, date: 7, topics: 'a', weekdays: [1], amount: 3, category: [] }]),
    )
    expect(nothing.problems[0]).toBe("This entry isn't a readable item.")
    expect(wrong).toMatchObject({ title: '', date: null, topics: [], weekdays: [], amount: '', category: '' })
    expect(wrong.problems).toHaveLength(8)
  })
  it('rejects empty, oversized and overlong input', () => {
    expect(parseImport(wrap([]), today, none).ok).toBe(false)
    expect(parseImport('{"accountability":1,"items":5}', today, none).ok).toBe(false)
    expect(parseImport(wrap(Array(201).fill({ type: 'weekly', title: 'a' })), today, none).ok).toBe(false)
    expect(items(wrap(Array(200).fill({ type: 'weekly', title: 'a' })))).toHaveLength(200)
    expect(parseImport(wrap([{ type: 'weekly', title: 'a' }]) + ' '.repeat(100_000), today, none).ok).toBe(false)
  })
  it('parses the sample in the prompt without problems', () => {
    const prompt = buildPrompt(today)
    expect(prompt).toContain('Today is 2026-12-29')
    // In an empty chat the AI must ask for details before it sees the format.
    expect(prompt.indexOf('do NOT write any JSON yet')).toBeGreaterThan(-1)
    expect(prompt.indexOf('do NOT write any JSON yet')).toBeLessThan(prompt.indexOf('```json'))
    const parsed = items(prompt)
    expect(parsed.map((i) => i.type)).toEqual(['exam', 'class', 'practice', 'weekly', 'long', 'task'])
    expect(parsed.flatMap((i) => i.problems)).toEqual([])
    expect(parsed[0].date).toBe('2027-01-12')
  })
})
