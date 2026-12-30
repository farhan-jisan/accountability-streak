import { useState, type FormEvent } from 'react'
import { addExam } from '../data/actions'
import { useGroupData } from '../data/store'
import { spreadExam } from '../logic/exams'
import { isDay } from '../logic/dates'
import { Field, FormError, readTopics, Submit, useSave } from './forms'
import { shortDay } from './format'
import { Sheet } from './Sheet'

export function AddExamSheet({ onClose }: { onClose: () => void }) {
  const { today, me } = useGroupData()
  const [subject, setSubject] = useState('')
  const [date, setDate] = useState('')
  const [text, setText] = useState('')
  const { busy, error, setError, save } = useSave()
  const topics = readTopics(text)

  const preview =
    isDay(date) && date >= today
      ? spreadExam({ id: 'preview', uid: me.uid, subject: subject.trim() || 'Exam', date, topics }, today)
      : null
  const days = new Map<string, string[]>()
  preview?.tasks.forEach((t) => days.set(t.originalDue, [...(days.get(t.originalDue) ?? []), t.title]))

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!subject.trim()) return
    if (date < today) return setError('Choose today or a later date.')
    if (topics.length > 100 || topics.some((t) => t.length > 110))
      return setError('Use up to 100 topics, each under 110 characters.')
    save(() => addExam(subject, date, topics), onClose)
  }

  return (
    <Sheet title="New exam" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="Subject">
          <input required maxLength={80} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <Field label="Exam date">
          <input type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Topics" hint="One on each line.">
          <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        {preview && (
          <section>
            <h3>Your days</h3>
            {preview.tight && (
              <p className="red">The exam is very close, so there is no spare day. Start on these today.</p>
            )}
            {days.size === 0 ? (
              <p>Add topics to see how they spread out.</p>
            ) : (
              <ul className="lines">
                {[...days].map(([day, titles]) => (
                  <li key={day}>
                    <strong>{shortDay(day)}</strong>
                    <p>{titles.join(', ')}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        <FormError message={error} />
        <Submit busy={busy}>Add exam</Submit>
      </form>
    </Sheet>
  )
}
