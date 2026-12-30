import { useState, type FormEvent } from 'react'
import { addRepeat, pauseRepeat } from '../data/actions'
import { useGroupData } from '../data/store'
import type { Repeat } from '../types'
import { Field, FormError, Submit, useSave, WeekdayPicker } from './forms'
import { Sheet } from './Sheet'

export function AddRepeatSheet({ type, onClose }: { type: Repeat['type']; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [days, setDays] = useState<number[]>([])
  const { busy, error, setError, save } = useSave()
  const lecture = type === 'class'

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    if (days.length === 0) return setError('Pick at least one day.')
    save(() => addRepeat(type, title, lecture ? '' : amount, days), onClose)
  }

  return (
    <Sheet title={lecture ? 'New class' : 'New practice'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label={lecture ? 'Class name' : 'What to practise'}>
          <input required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        {!lecture && (
          <Field label="How much (optional)" hint="For example, 10 problems.">
            <input maxLength={40} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
        )}
        <WeekdayPicker value={days} onChange={setDays} />
        <FormError message={error} />
        <Submit busy={busy}>{lecture ? 'Add class' : 'Add practice'}</Submit>
      </form>
    </Sheet>
  )
}

export function PauseSheet({ repeat, onClose }: { repeat: Repeat; onClose: () => void }) {
  const { today } = useGroupData()
  const [until, setUntil] = useState('')
  const { busy, error, save } = useSave()

  function submit(e: FormEvent) {
    e.preventDefault()
    save(() => pauseRepeat(repeat, until), onClose)
  }

  return (
    <Sheet title={`Pause ${repeat.title}`} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="Paused through" hint="Your group can see the pause. Today's task stays.">
          <input type="date" required min={today} value={until} onChange={(e) => setUntil(e.target.value)} />
        </Field>
        <FormError message={error} />
        <Submit busy={busy}>Pause</Submit>
      </form>
    </Sheet>
  )
}
