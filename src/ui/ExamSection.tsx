import { useState, type FormEvent } from 'react'
import { moveExam, removeExam } from '../data/actions'
import { useGroupData } from '../data/store'
import type { Exam } from '../types'
import { AddExamSheet } from './AddExamSheet'
import { Field, FormError, Submit, useSave } from './forms'
import { countdown, shortDay } from './format'
import { Confirm, Sheet } from './Sheet'
import { showError } from './toast'

function MoveSheet({ exam, onClose }: { exam: Exam; onClose: () => void }) {
  const { today } = useGroupData()
  const [date, setDate] = useState(exam.date)
  const { busy, error, setError, save } = useSave()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (date < today) return setError('Choose today or a later date.')
    save(() => moveExam(exam, date), onClose)
  }

  return (
    <Sheet title={`Move ${exam.subject}`} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="New date" hint="Future tasks are spread again. Today's and owed tasks stay.">
          <input type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <FormError message={error} />
        <Submit busy={busy}>Move exam</Submit>
      </form>
    </Sheet>
  )
}

export function ExamSection() {
  const { today, me, exams, mine } = useGroupData()
  const [adding, setAdding] = useState(false)
  const [moving, setMoving] = useState<Exam | null>(null)
  const [removing, setRemoving] = useState<Exam | null>(null)
  const upcoming = exams.filter((e) => e.uid === me.uid && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))

  return (
    <section>
      <div className="row between">
        <h2>Exams</h2>
        <button type="button" className="primary" onClick={() => setAdding(true)}>
          Add exam
        </button>
      </div>
      {upcoming.length === 0 ? (
        <p>No exams coming. Add one and its topics are spread over the days you have.</p>
      ) : (
        <ul className="lines sheet-paper">
          {upcoming.map((exam) => {
            const tasks = mine.filter((t) => t.sourceId === exam.id && t.kind === 'exam')
            const done = tasks.filter((t) => t.status === 'done').length
            return (
              <li key={exam.id}>
                <strong>{exam.subject}</strong>
                <p className="meta">
                  {shortDay(exam.date)}, {countdown(exam.date, today)}
                </p>
                {tasks.length > 0 && (
                  <p>
                    {done} of {tasks.length} topics done
                  </p>
                )}
                <div className="row">
                  <button type="button" className="link" onClick={() => setMoving(exam)}>
                    Change date
                  </button>
                  <button type="button" className="link red" onClick={() => setRemoving(exam)}>
                    Remove
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {adding && <AddExamSheet onClose={() => setAdding(false)} />}
      {moving && <MoveSheet exam={moving} onClose={() => setMoving(null)} />}
      {removing && (
        <Confirm
          title={`Remove ${removing.subject}?`}
          detail="Only future tasks go. Today's, owed and finished tasks stay."
          action="Remove exam"
          onConfirm={() => removeExam(removing).catch(showError)}
          onClose={() => setRemoving(null)}
        />
      )}
    </section>
  )
}
