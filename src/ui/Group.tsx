import { useState } from 'react'
import { logOut } from '../data/session'
import { useGroupData } from '../data/store'
import { CopyButton } from './CopyButton'
import { friendsOf, personStats } from './people'
import { PersonDetail } from './PersonDetail'
import { showError } from './toast'

export function Group() {
  const data = useGroupData()
  const [shown, setShown] = useState('')
  const people = [...friendsOf(data), data.me]

  return (
    <>
      <h1>{data.groupName}</h1>
      <section>
        <h2>Invite a friend</h2>
        <p className="link-text">{data.inviteLink}</p>
        <div className="row">
          <CopyButton className="primary" label="Copy invite link" text={() => data.inviteLink} />
        </div>
      </section>
      <section>
        <h2>People</h2>
        <ul className="lines sheet-paper">
          {people.map((person) => {
            const s = personStats(data, person)
            const expanded = shown === person.uid
            return (
              <li key={person.uid}>
                <button
                  type="button"
                  className="person"
                  aria-expanded={expanded}
                  onClick={() => setShown(expanded ? '' : person.uid)}
                >
                  <strong>{person.uid === data.me.uid ? `${person.name} (you)` : person.name}</strong>
                  <span className="stats">
                    <span className={s.owed ? 'red' : undefined}>{s.owed} owed</span>
                    <span>streak {s.streak}</span>
                  </span>
                  <span className="more">{expanded ? 'Hide' : 'Show'}</span>
                </button>
                {expanded && <PersonDetail member={person} />}
              </li>
            )
          })}
        </ul>
      </section>
      <button type="button" className="link" onClick={() => logOut().catch(showError)}>
        Log out
      </button>
    </>
  )
}
