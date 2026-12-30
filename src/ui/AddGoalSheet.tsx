import { useState, type FormEvent } from 'react'
import { addGoal } from '../data/actions'
import { useGroupData } from '../data/store'
import type { Goal } from '../types'
import { Field, FormError, Submit, useSave } from './forms'
import { Sheet } from './Sheet'

export function AddGoalSheet({ type, onClose }: { type: Goal['type']; onClose: () => void }) {
  const { today, me, goals } = useGroupData()
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Academics')
  const [deadline, setDeadline] = useState('')
  const [parentId, setParentId] = useState('')
  const { busy, error, save } = useSave()
  const long = goals.filter((g) => g.uid === me.uid && g.type === 'long' && g.status === 'open')
  const weekly = type === 'weekly'

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const parent = long.find((g) => g.id === parentId)
    save(
      () =>
        addGoal({
          type,
          title,
          category: weekly ? (parent?.category ?? '') : category,
          deadline: weekly ? null : deadline,
          parentId: weekly ? parentId || null : null,
        }),
      onClose,
    )
  }

  return (
    <Sheet title={weekly ? 'New goal for this week' : 'New long-term goal'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="Goal">
          <input required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        {weekly ? (
          <>
            {long.length > 0 && (
              <Field label="Part of">
                <select value={parentId} onChange={(e) => setParentId(e.target.value)}>
                  <option value="">No long-term goal</option>
                  {long.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <small>Weekly goals lock at the end of Monday. After that you have 10 minutes to fix a new one.</small>
          </>
        ) : (
          <>
            <Field label="Category">
              <input required maxLength={100} value={category} onChange={(e) => setCategory(e.target.value)} />
            </Field>
            <Field label="Deadline">
              <input type="date" required min={today} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </Field>
          </>
        )}
        <FormError message={error} />
        <Submit busy={busy}>Add goal</Submit>
      </form>
    </Sheet>
  )
}
