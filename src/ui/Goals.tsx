import { useState } from 'react'
import { useGroupData } from '../data/store'
import { addDays, weekStart } from '../logic/dates'
import type { Goal } from '../types'
import { AddGoalSheet } from './AddGoalSheet'
import { GoalItem } from './GoalItem'

const list = (goals: Goal[]) => (
  <ul className="lines sheet-paper">
    {goals.map((goal) => (
      <GoalItem key={goal.id} goal={goal} />
    ))}
  </ul>
)

export function Goals() {
  const { today, me, goals } = useGroupData()
  const [adding, setAdding] = useState<Goal['type'] | null>(null)
  const mine = goals.filter((g) => g.uid === me.uid)
  const monday = weekStart(today)
  const week = mine.filter((g) => g.type === 'weekly' && g.weekStart === monday)
  const unchecked = mine.filter((g) => g.type === 'weekly' && g.weekStart! < monday && g.status === 'open')
  const long = mine
    .filter((g) => g.type === 'long')
    .sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'))

  return (
    <>
      <h1>Goals</h1>
      {unchecked.length > 0 && (
        <section>
          <h2>Still to check in</h2>
          {list(unchecked)}
        </section>
      )}
      <section>
        <div className="row between">
          <h2>This week</h2>
          <button type="button" className="primary" onClick={() => setAdding('weekly')}>
            Add weekly goal
          </button>
        </div>
        {week.length ? list(week) : <p>No goals this week. Pick one or two you can finish by Sunday.</p>}
        {week.some((g) => g.status === 'open') && today < addDays(monday, 6) && <p className="meta">Check in on Sunday.</p>}
      </section>
      <section>
        <div className="row between">
          <h2>Long-term</h2>
          <button type="button" onClick={() => setAdding('long')}>
            Add long-term goal
          </button>
        </div>
        {long.length ? list(long) : <p>Nothing yet. Add the bigger thing your weeks are working toward.</p>}
      </section>
      {adding && <AddGoalSheet type={adding} onClose={() => setAdding(null)} />}
    </>
  )
}
