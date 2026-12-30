import { setDone } from '../data/actions'
import type { Day, Task } from '../types'
import { lateText, relativeDay } from './format'
import { showError } from './toast'

/** IDs ticked a moment ago, so only those ticks draw themselves. */
const fresh = new Set<string>()

function toggle(task: Task, done: boolean) {
  if (done) {
    fresh.add(task.id)
    setTimeout(() => fresh.delete(task.id), 600)
  }
  // Firestore updates the screen straight away; only failures need saying.
  setDone(task, done).catch(showError)
}

interface Props {
  task: Task
  today: Day
  challenged: boolean
  onOpen: (task: Task) => void
  planned?: boolean
}

export function TaskRow({ task, today, challenged, onOpen, planned }: Props) {
  const done = task.status === 'done'
  const owed = task.status === 'open' && task.originalDue < today
  // Done tasks can be undone on the same day only.
  const locked = done && task.doneOn !== today

  return (
    <li className="task">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={task.title}
        className={fresh.has(task.id) ? 'tick fresh' : 'tick'}
        disabled={locked}
        onClick={() => toggle(task, !done)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          {done && <path d="M6.5 12.5 L10.5 17 L20 5" pathLength="1" />}
        </svg>
      </button>
      <button type="button" className="task-text" onClick={() => onOpen(task)}>
        <span className={done ? 'done-title' : undefined}>
          <span className={owed ? 'marker' : undefined}>{task.title}</span>
        </span>
        {owed && <span className="meta">{lateText(task.originalDue, today)}</span>}
        {planned && <span className="meta">planned for {relativeDay(task.planDate, today)}</span>}
        {challenged && <span className="meta red">challenged</span>}
      </button>
    </li>
  )
}
