import { useState, type FormEvent } from 'react'
import { comment, removeTask } from '../data/actions'
import { useComments, useGroupData } from '../data/store'
import type { Comment, Task } from '../types'
import { Field, FormError, useSave } from './forms'
import { lateText, shortDay } from './format'
import { justAdded } from './records'
import { Sheet } from './Sheet'
import { showError } from './toast'

const STATUS = { open: 'Not done yet', done: 'Done', missed: 'Missed', skipped: 'Skipped while catching up' }

export function TaskSheet({ task, onClose }: { task: Task; onClose: () => void }) {
  const { today, me } = useGroupData()
  const comments = useComments(task.id)
  const [text, setText] = useState('')
  const { busy, error, save } = useSave()
  const mine = task.uid === me.uid
  const removable =
    mine && task.status === 'open' && (task.originalDue > today || (task.kind === 'oneoff' && justAdded(task)))
  const answering = mine && comments.some((c) => c.type === 'challenge' && c.open)
  const late = task.status === 'open' && task.originalDue < today

  function send(type: Comment['type']) {
    if (!text.trim()) return
    save(
      () => comment(task, text, type),
      () => setText(''),
    )
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    send('comment')
  }

  return (
    <Sheet title={task.title} onClose={onClose}>
      <p>
        Due {shortDay(task.originalDue)}. {late ? lateText(task.originalDue, today) : STATUS[task.status]}.
      </p>
      {comments.length > 0 && (
        <ul className="lines">
          {comments.map((c) => (
            <li key={c.id}>
              <strong>{c.name}</strong>
              {c.type === 'challenge' && <span className="meta red">{c.open ? 'challenge, waiting for a reply' : 'challenge, answered'}</span>}
              <p>{c.text}</p>
            </li>
          ))}
        </ul>
      )}
      <form className="stack" onSubmit={submit}>
        <Field label={answering ? 'Your reply' : 'Comment'}>
          <textarea rows={2} maxLength={500} required value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <FormError message={error} />
        <div className="row">
          <button type="submit" className="primary" disabled={busy}>
            {answering ? 'Send reply' : 'Add comment'}
          </button>
          {!mine && task.status === 'done' && (
            <button type="button" disabled={busy || !text.trim()} onClick={() => send('challenge')}>
              Challenge this done
            </button>
          )}
        </div>
        {!mine && task.status === 'done' && <small>To challenge, write what you doubt first.</small>}
      </form>
      {removable && (
        <button
          type="button"
          className="link red"
          onClick={() => {
            removeTask(task).catch(showError)
            onClose()
          }}
        >
          Remove task
        </button>
      )}
    </Sheet>
  )
}
