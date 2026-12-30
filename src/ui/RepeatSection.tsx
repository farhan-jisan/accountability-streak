import { useState } from 'react'
import { pauseRepeat, removeRepeat } from '../data/actions'
import { useGroupData } from '../data/store'
import type { Repeat } from '../types'
import { shortDay, WEEKDAYS } from './format'
import { AddRepeatSheet, PauseSheet } from './RepeatSheets'
import { Confirm } from './Sheet'
import { showError } from './toast'

const TEXT = {
  class: {
    heading: 'Classes',
    add: 'Add class',
    empty: 'No classes yet. Add your timetable to get a lecture review on each class day.',
  },
  practice: {
    heading: 'Practice',
    add: 'Add practice',
    empty: 'No practice yet. Add something small to repeat each week.',
  },
}

export function RepeatSection({ type }: { type: Repeat['type'] }) {
  const { today, me, repeats } = useGroupData()
  const [adding, setAdding] = useState(false)
  const [pausing, setPausing] = useState<Repeat | null>(null)
  const [removing, setRemoving] = useState<Repeat | null>(null)
  const list = repeats.filter((r) => r.uid === me.uid && r.type === type).sort((a, b) => a.title.localeCompare(b.title))
  const text = TEXT[type]

  return (
    <section>
      <div className="row between">
        <h2>{text.heading}</h2>
        <button type="button" onClick={() => setAdding(true)}>
          {text.add}
        </button>
      </div>
      {list.length === 0 ? (
        <p>{text.empty}</p>
      ) : (
        <ul className="lines sheet-paper">
          {list.map((repeat) => {
            const paused = repeat.pausedUntil !== null && repeat.pausedUntil >= today
            return (
              <li key={repeat.id}>
                <strong>{repeat.title}</strong>
                {repeat.amount && <span className="meta">{repeat.amount}</span>}
                <p className="meta">{repeat.weekdays.map((d) => WEEKDAYS[d]).join(', ')}</p>
                {paused && <p>Paused through {shortDay(repeat.pausedUntil!)}</p>}
                <div className="row">
                  {paused ? (
                    <button type="button" className="link" onClick={() => pauseRepeat(repeat, null).catch(showError)}>
                      Resume
                    </button>
                  ) : (
                    <button type="button" className="link" onClick={() => setPausing(repeat)}>
                      Pause
                    </button>
                  )}
                  <button type="button" className="link red" onClick={() => setRemoving(repeat)}>
                    Remove
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {adding && <AddRepeatSheet type={type} onClose={() => setAdding(false)} />}
      {pausing && <PauseSheet repeat={pausing} onClose={() => setPausing(null)} />}
      {removing && (
        <Confirm
          title={`Remove ${removing.title}?`}
          detail="Only future tasks go. Today's, owed and finished tasks stay."
          action={type === 'class' ? 'Remove class' : 'Remove practice'}
          onConfirm={() => removeRepeat(removing).catch(showError)}
          onClose={() => setRemoving(null)}
        />
      )}
    </section>
  )
}
