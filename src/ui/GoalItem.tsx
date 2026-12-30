import { useState, type FormEvent } from 'react'
import { checkIn, editGoal, removeGoal } from '../data/actions'
import { useGroupData } from '../data/store'
import { addDays, weekStart } from '../logic/dates'
import type { Goal } from '../types'
import { Field, FormError, Submit, useSave } from './forms'
import { shortDay } from './format'
import { justAdded } from './records'
import { Confirm, Sheet } from './Sheet'
import { showError } from './toast'

function EditSheet({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const [title, setTitle] = useState(goal.title)
  const { busy, error, save } = useSave()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (title.trim()) save(() => editGoal(goal, title), onClose)
  }

  return (
    <Sheet title="Edit goal" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="Goal">
          <input required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <FormError message={error} />
        <Submit busy={busy}>Save goal</Submit>
      </form>
    </Sheet>
  )
}

function MissedSheet({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const { busy, error, setError, save } = useSave()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!reason.trim()) return setError('Say in a few words what got in the way.')
    save(() => checkIn(goal, 'missed', reason), onClose)
  }

  return (
    <Sheet title="Missed this one" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="What got in the way?" hint="Your group sees this. It can't be changed later.">
          <textarea rows={3} required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <FormError message={error} />
        <Submit busy={busy}>Mark missed</Submit>
      </form>
    </Sheet>
  )
}

export function GoalItem({ goal }: { goal: Goal }) {
  const { today, mine, goals } = useGroupData()
  const [sheet, setSheet] = useState<'edit' | 'missed' | 'remove' | null>(null)
  const weekly = goal.type === 'weekly'
  const open = goal.status === 'open'
  const linked = mine.filter((t) => t.goalId === goal.id)
  const parent = goals.find((g) => g.id === goal.parentId)
  const unlocked = !weekly || today === goal.weekStart || justAdded(goal)
  const canCheckIn = open && (!weekly || today >= addDays(goal.weekStart!, 6))
  const earlier = weekly && goal.weekStart! < weekStart(today)
  const close = () => setSheet(null)

  return (
    <li>
      <strong>{goal.title}</strong>
      <p className="meta">
        {[
          earlier ? `Week of ${shortDay(goal.weekStart!)}` : '',
          goal.category,
          goal.deadline ? `by ${shortDay(goal.deadline)}` : '',
          parent ? `part of ${parent.title}` : '',
        ]
          .filter(Boolean)
          .join(', ')}
      </p>
      {linked.length > 0 && (
        <p>
          {linked.filter((t) => t.status === 'done').length} of {linked.length} tasks done
        </p>
      )}
      {goal.status === 'done' && <p className="green">Done</p>}
      {goal.status === 'missed' && <p>Missed. {goal.reason}</p>}
      <div className="row">
        {canCheckIn && (
          <>
            <button type="button" onClick={() => checkIn(goal, 'done', '').catch(showError)}>
              Mark done
            </button>
            <button type="button" onClick={() => setSheet('missed')}>
              Mark missed
            </button>
          </>
        )}
        {unlocked && (
          <>
            {open && (
              <button type="button" className="link" onClick={() => setSheet('edit')}>
                Edit
              </button>
            )}
            <button type="button" className="link red" onClick={() => setSheet('remove')}>
              Remove
            </button>
          </>
        )}
      </div>
      {sheet === 'edit' && <EditSheet goal={goal} onClose={close} />}
      {sheet === 'missed' && <MissedSheet goal={goal} onClose={close} />}
      {sheet === 'remove' && (
        <Confirm
          title="Remove this goal?"
          detail="Tasks linked to it stay in your list."
          action="Remove goal"
          onConfirm={() => removeGoal(goal).catch(showError)}
          onClose={close}
        />
      )}
    </li>
  )
}
