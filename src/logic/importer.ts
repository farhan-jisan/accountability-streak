import type { Day } from '../types'
import { addDays, isDay } from './dates'

export interface ImportItem {
  key: string
  type: 'exam' | 'class' | 'practice' | 'weekly' | 'long' | 'task'
  title: string
  date: Day | null
  topics: string[]
  weekdays: number[]
  amount: string
  category: string
  problems: string[]
  duplicate: boolean
}
export type ImportResult = { ok: true; items: ImportItem[] } | { ok: false; error: string }

const MAX_CHARS = 100_000
const MAX_ITEMS = 200
const TYPES: ImportItem['type'][] = ['exam', 'class', 'practice', 'weekly', 'long', 'task']
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

export function buildPrompt(today: Day): string {
  const sample = {
    accountability: 1,
    items: [
      { type: 'exam', title: 'Physics midterm', date: addDays(today, 14), topics: ['Kinematics', 'Forces'] },
      { type: 'class', title: 'Calculus', weekdays: ['Mon', 'Wed'] },
      { type: 'practice', title: 'Coding problems', weekdays: ['Tue', 'Thu'], amount: '2 problems' },
      { type: 'weekly', title: 'Finish the lab report' },
      { type: 'long', title: 'Raise my GPA', date: addDays(today, 120), category: 'Academics' },
      { type: 'task', title: 'Email the professor', date: addDays(today, 1) },
    ],
  }
  return `Today is ${today}. Help me make a plan for my study app. Work in two steps.

STEP 1: Check what you know about me.
Look for my real details in this chat, in this message and in any files I attached: exams, classes, practice, goals or tasks. The example in step 2 is not about me.

If you have none, do NOT write any JSON yet. Reply only with these questions, then wait for my answer:
1. Which exams are coming up, on what dates, and what topics does each one cover?
2. Which classes do you have, and on which weekdays?
3. What do you want to practise regularly, how much, and on which days?
4. What do you want to finish this week?
5. What are your long-term goals, and by when?
6. Any one-off tasks with a date?
Tell me I can skip any question, answer roughly, or send a syllabus, a photo of my timetable or my notes instead.

If you have some details but something important is missing, such as an exam date, its topics or class days, ask only about that first. If I say I don't know or want to skip it, carry on without it.

STEP 2: Once you have my details, reply with one JSON block in exactly this shape:

\`\`\`json
${JSON.stringify(sample, null, 2)}
\`\`\`

Rules:
- "type" is one of: exam, class (weekly lecture), practice (repeating), weekly (goal for this week), long (long-term goal), task (one-off).
- "date" is YYYY-MM-DD and never in the past: the exam date, the task date, or the long-term goal's deadline.
- "weekdays" uses Mon, Tue, Wed, Thu, Fri, Sat, Sun, for class and practice.
- Split each exam into topics small enough for one study session, because the app gives each topic its own day. "Chapters 1 to 4" becomes four topics: Chapter 1, Chapter 2, Chapter 3, Chapter 4.
- Include only what I told you or sent you. Never invent exams, dates or topics.
- Leave out an exam or task that has no date, and a class or practice that has no weekdays. List anything you left out after the JSON block.
- At most ${MAX_ITEMS} items. The items above are made-up examples that show the format. Never copy them into my plan.`
}

/** Index of the brace closing the one at `start`, ignoring braces inside strings. -1 if unclosed. */
function closingBrace(text: string, start: number): number {
  let depth = 0
  let inString = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return i
  }
  return -1
}

/** The last JSON object in the text marked with "accountability": 1. */
function findPlan(text: string): Record<string, unknown> | null {
  let found: Record<string, unknown> | null = null
  let parsedUpTo = -1
  for (const { index } of text.matchAll(/\{\s*"/g)) {
    if (index <= parsedUpTo) continue
    const end = closingBrace(text, index)
    if (end < 0) continue
    try {
      const value = JSON.parse(text.slice(index, end + 1))
      parsedUpTo = end
      if (value.accountability === 1) found = value
    } catch {
      // Not JSON; a later brace may still start the real block.
    }
  }
  return found
}

function readItem(raw: unknown, index: number, today: Day, titles: Set<string>): ImportItem {
  const problems: string[] = []
  const isObject = typeof raw === 'object' && raw !== null && !Array.isArray(raw)
  if (!isObject) problems.push("This entry isn't a readable item.")
  const data = (isObject ? raw : {}) as Record<string, unknown>
  const absent = (v: unknown) => v === undefined || v === null || v === ''

  const text = (field: string): string => {
    const v = data[field]
    if (typeof v === 'string') return v.trim()
    if (!absent(v)) problems.push(`The ${field} should be text.`)
    return ''
  }
  const list = (field: string): string[] => {
    const v = data[field]
    if (absent(v)) return []
    if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v.map((x) => x.trim()).filter(Boolean)
    problems.push(`The ${field} should be a list of text.`)
    return []
  }

  const type = TYPES.find((t) => t === data.type)
  if (!type) problems.push("The type is missing or isn't one the app knows.")
  const title = text('title')
  if (!title) problems.push('The title is missing.')
  if (title.length > 200) problems.push('The title is longer than 200 characters.')

  let date: Day | null = null
  if (!absent(data.date)) {
    if (!isDay(data.date)) problems.push("The date isn't a real YYYY-MM-DD date.")
    else {
      date = data.date
      if (date < today) problems.push('The date is in the past.')
    }
  } else if (type === 'exam' || type === 'task') problems.push('The date is missing.')

  const weekdays: number[] = []
  for (const name of list('weekdays')) {
    const day = WEEKDAYS.indexOf(name.slice(0, 3).toLowerCase())
    if (day < 0) problems.push(`"${name}" isn't a weekday.`)
    else if (!weekdays.includes(day)) weekdays.push(day)
  }
  if ((type === 'class' || type === 'practice') && weekdays.length === 0) problems.push('No weekdays are chosen.')

  const topics = [...new Set(list('topics'))]
  const amount = text('amount')
  const category = text('category')

  return {
    key: `item-${index}`,
    type: type ?? 'task',
    title,
    date,
    topics,
    weekdays: weekdays.sort((a, b) => a - b),
    amount,
    category,
    problems,
    duplicate: titles.has(title.toLowerCase()),
  }
}

export function parseImport(text: string, today: Day, existing: { titles: string[] }): ImportResult {
  const fail = (error: string): ImportResult => ({ ok: false, error })
  if (text.length > MAX_CHARS) return fail('That text is too long. Paste only the reply from your AI.')
  const plan = findPlan(text)
  if (!plan) {
    return fail("Couldn't find a plan in that text. Copy the AI prompt, give it to your AI with your material, and paste its whole reply here.")
  }
  const { items } = plan
  if (!Array.isArray(items) || items.length === 0) return fail('The reply has no items. Ask your AI to try again.')
  if (items.length > MAX_ITEMS) return fail(`The reply has more than ${MAX_ITEMS} items. Ask your AI for fewer.`)

  const titles = new Set(existing.titles.map((t) => t.trim().toLowerCase()).filter(Boolean))
  return { ok: true, items: items.map((raw, i) => readItem(raw, i, today, titles)) }
}
