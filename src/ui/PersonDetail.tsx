import { useEffect, useState } from 'react'
import { loadHistory, useGroupData } from '../data/store'
import { friendlyError } from '../data/session'
import { weekStart } from '../logic/dates'
import type { Member, Task } from '../types'
import { lateText, shortDay } from './format'
import { TaskSheet } from './TaskSheet'

function statusText(task: Task, today: string) {
  if (task.status === 'done') return task.doneOn! > task.originalDue ? `done ${lateText(task.originalDue, task.doneOn!)}` : 'done'
  if (task.status === 'open') return task.originalDue < today ? lateText(task.originalDue, today) : 'to do'
  return task.status
}

/** One person's pauses, goals and last 14 days. */
export function PersonDetail({ member }: { member: Member }) {
  const data = useGroupData()
  const { today } = data
  const [history, setHistory] = useState<Task[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Task | null>(null)

  useEffect(() => {
    loadHistory(member.uid).then(setHistory, (e) => setError(friendlyError(e)))
  }, [member.uid, today])

  const pauses = data.repeats.filter((r) => r.uid === member.uid && r.pausedUntil && r.pausedUntil >= today)
  const goals = data.goals.filter((g) => g.uid === member.uid && (g.type === 'long' || g.weekStart! >= weekStart(today) || g.reason))
  const challenged = new Set(data.challenges.map((c) => c.taskId))

  return (
    <div className="detail">
      {pauses.map((r) => (
        <p key={r.id}>
          Paused {r.title} through {shortDay(r.pausedUntil!)}
        </p>
      ))}
      {goals.length > 0 && (
        <>
          <h3>Goals</h3>
          <ul className="lines">
            {goals.map((g) => (
              <li key={g.id}>
                {g.title}
                <span className="meta">{g.type === 'long' ? 'long-term' : `week of ${shortDay(g.weekStart!)}`}</span>
                {g.status !== 'open' && <span className="meta">{g.status}</span>}
                {g.reason && <p>{g.reason}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>Last 14 days</h3>
      {error ? (
        <p className="error">{error}</p>
      ) : history === null ? (
        <p>Loading…</p>
      ) : history.length === 0 ? (
        <p>No tasks in the last two weeks.</p>
      ) : (
        <ul className="lines">
          {history.map((task) => (
            <li key={task.id}>
              <button type="button" className="task-text" onClick={() => setOpen(task)}>
                <span>
                  <span className={task.status === 'open' && task.originalDue < today ? 'marker' : undefined}>{task.title}</span>
                </span>
                <span className="meta">
                  {shortDay(task.originalDue)}, {statusText(task, today)}
                </span>
                {challenged.has(task.id) && <span className="meta red">challenged</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <TaskSheet task={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
