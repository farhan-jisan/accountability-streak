import { useState } from 'react'
import type { ImportItem } from '../logic/importer'
import type { Day } from '../types'
import { Field, readTopics, WeekdayPicker } from './forms'

const TYPE_NAMES = {
  exam: 'Exam',
  class: 'Class',
  practice: 'Practice',
  weekly: 'Weekly goal',
  long: 'Long-term goal',
  task: 'Task',
}

interface Props {
  item: ImportItem
  ticked: boolean
  today: Day
  onTick: (ticked: boolean) => void
  onEdit: (changes: Partial<ImportItem>) => void
}

export function ImportRow({ item, ticked, today, onTick, onEdit }: Props) {
  const { type } = item
  const blocked = item.problems.length > 0
  // Kept as typed, so new lines aren't swallowed while writing.
  const [topics, setTopics] = useState(item.topics.join('\n'))

  return (
    <li>
      <label className="check">
        <input type="checkbox" checked={ticked && !blocked} disabled={blocked} onChange={(e) => onTick(e.target.checked)} />
        <span>
          <strong>{item.title || 'No title'}</strong>
          <span className="meta">{TYPE_NAMES[type]}</span>
        </span>
      </label>
      {item.duplicate && <p className="meta">You may already have this.</p>}
      {item.problems.map((p, i) => (
        <p key={i} className="red">
          {p}
        </p>
      ))}
      <details>
        <summary>Edit</summary>
        <div className="stack">
          <Field label="Title">
            <input value={item.title} onChange={(e) => onEdit({ title: e.target.value })} />
          </Field>
          {(type === 'exam' || type === 'task' || type === 'long') && (
            <Field label={type === 'long' ? 'Deadline' : 'Date'}>
              <input type="date" min={today} value={item.date ?? ''} onChange={(e) => onEdit({ date: e.target.value || null })} />
            </Field>
          )}
          {type === 'exam' && (
            <Field label="Topics" hint="One on each line.">
              <textarea
                rows={4}
                value={topics}
                onChange={(e) => {
                  setTopics(e.target.value)
                  onEdit({ topics: readTopics(e.target.value) })
                }}
              />
            </Field>
          )}
          {(type === 'class' || type === 'practice') && (
            <WeekdayPicker value={item.weekdays} onChange={(weekdays) => onEdit({ weekdays })} />
          )}
          {type === 'practice' && (
            <Field label="Amount">
              <input value={item.amount} onChange={(e) => onEdit({ amount: e.target.value })} />
            </Field>
          )}
          {type === 'long' && (
            <Field label="Category">
              <input value={item.category} onChange={(e) => onEdit({ category: e.target.value })} />
            </Field>
          )}
        </div>
      </details>
    </li>
  )
}
