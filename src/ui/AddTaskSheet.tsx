import { useState, type FormEvent } from 'react'
import { addTask } from '../data/actions'
import { useGroupData } from '../data/store'
import { weekStart } from '../logic/dates'
import { Field, FormError, Submit, useSave } from './forms'
import { Sheet } from './Sheet'

export function AddTaskSheet({ onClose }: { onClose: () => void }) {
  const { today, goals, me } = useGroupData()
  const [title, setTitle] = useState('')
  const [day, setDay] = useState(today)
  const [goalId, setGoalId] = useState('')
  const { busy, error, save } = useSave()
  const weekly = goals.filter(
    (g) => g.uid === me.uid && g.type === 'weekly' && g.weekStart === weekStart(today) && g.status === 'open',
  )

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    save(() => addTask(title, day, goalId || null), onClose)
  }

  return (
    <Sheet title="New task" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="What needs doing?">
          <input required maxLength={200} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Day">
          <input type="date" required min={today} value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
        {weekly.length > 0 && (
          <Field label="Counts toward">
            <select value={goalId} onChange={(e) => setGoalId(e.target.value)}>
              <option value="">No goal</option>
              {weekly.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </Field>
        )}
        <small>A task for today can only be removed in the first 10 minutes.</small>
        <FormError message={error} />
        <Submit busy={busy}>Add task</Submit>
      </form>
    </Sheet>
  )
}
