import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useGroupData } from '../data/store'
import { todayList } from '../logic/carry'
import { addDays } from '../logic/dates'
import type { Task } from '../types'
import { AddTaskSheet } from './AddTaskSheet'
import { DayStrip } from './DayStrip'
import { plural, shortDay } from './format'
import { Friends } from './Friends'
import { personStats } from './people'
import { TaskRow } from './TaskRow'
import { TaskSheet } from './TaskSheet'

export function Today() {
  const data = useGroupData()
  const { today, me, mine } = data
  const [open, setOpen] = useState<Task | null>(null)
  const [adding, setAdding] = useState(false)

  const recovering = me.recoveringSince !== null
  const list = todayList(mine, today, recovering)
  const exam = data.exams
    .filter((e) => e.uid === me.uid && e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  const { streak } = personStats(data, me)
  const challenges = data.challenges.filter((c) => c.taskUid === me.uid)
  const challenged = new Set(challenges.map((c) => c.taskId))
  const coming = mine
    .filter((t) => t.status === 'open' && t.originalDue > today && t.originalDue <= addDays(today, 7))
    .sort((a, b) => a.originalDue.localeCompare(b.originalDue) || a.title.localeCompare(b.title))

  const rows = (tasks: Task[], planned?: boolean) => (
    <ul className="lines sheet-paper">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          today={today}
          challenged={challenged.has(task.id)}
          onOpen={setOpen}
          planned={planned}
        />
      ))}
    </ul>
  )

  // Looked up again so the open sheet follows later changes.
  const shown = open && (mine.find((t) => t.id === open.id) ?? open)

  return (
    <>
      <header className="row between">
        <h1>{shortDay(today)}</h1>
        <p className="streak">Streak {plural(streak, 'day')}</p>
      </header>
      <div className="columns">
        <div>
          <DayStrip tasks={mine} exam={exam} today={today} />

          {recovering && (
            <p className="notice">
              You're catching up. Owed tasks are spread out, at most 2 a day, and practice is paused until 2 or fewer are
              left.
            </p>
          )}

          {challenges.length > 0 && (
            <section>
              <h2>Waiting for your reply</h2>
              <ul className="lines sheet-paper">
                {challenges.map((c) => {
                  const task = mine.find((t) => t.id === c.taskId)
                  return (
                    <li key={c.id}>
                      <strong>{c.name}</strong> challenged {task?.title ?? 'an older task'}
                      <p>{c.text}</p>
                      {task && (
                        <button type="button" onClick={() => setOpen(task)}>
                          Reply
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {list.owed.length > 0 && (
            <section>
              <h2>Owed</h2>
              {rows(list.owed)}
            </section>
          )}

          <section>
            <div className="row between">
              <h2>Today</h2>
              <button type="button" className="primary" onClick={() => setAdding(true)}>
                Add task
              </button>
            </div>
            {list.due.length > 0 ? (
              rows(list.due)
            ) : list.done.length > 0 ? (
              <p>Everything due today is done.</p>
            ) : (
              <p>
                Nothing due today. <Link to="/plan">Add an exam or a class</Link> and the days fill themselves.
              </p>
            )}
          </section>

          {list.done.length > 0 && (
            <section>
              <h2>Done</h2>
              {rows(list.done)}
            </section>
          )}

          {list.later.length > 0 && (
            <details>
              <summary>{plural(list.later.length, 'owed task')} planned for later days</summary>
              {rows(list.later, true)}
            </details>
          )}

          {coming.length > 0 && (
            <details>
              <summary>Coming up in the next week ({coming.length})</summary>
              <ul className="lines sheet-paper">
                {coming.map((task) => (
                  <li key={task.id}>
                    <button type="button" className="task-text" onClick={() => setOpen(task)}>
                      <span>{task.title}</span>
                      <span className="meta">{shortDay(task.originalDue)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
        <Friends />
      </div>
      {shown && <TaskSheet task={shown} onClose={() => setOpen(null)} />}
      {adding && <AddTaskSheet onClose={() => setAdding(false)} />}
    </>
  )
}
