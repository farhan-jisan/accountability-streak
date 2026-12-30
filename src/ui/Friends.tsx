import { Link } from 'react-router-dom'
import { useGroupData } from '../data/store'
import { CopyButton } from './CopyButton'
import { friendsOf, personStats } from './people'
import { buildSummary } from './summary'

export function Friends() {
  const data = useGroupData()
  const friends = friendsOf(data)

  return (
    <section className="friends">
      <h2>Friends</h2>
      {friends.length === 0 ? (
        <p>
          No one else yet. <Link to="/group">Send them the invite link.</Link>
        </p>
      ) : (
        <ul className="lines sheet-paper">
          {friends.map((friend) => {
            const s = personStats(data, friend)
            return (
              <li key={friend.uid}>
                <strong>{friend.name}</strong>
                <span className="stats">
                  <span>
                    {s.done} of {s.total} done
                  </span>
                  <span className={s.owed ? 'red' : undefined}>{s.owed} owed</span>
                  <span>streak {s.streak}</span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
      <div className="row">
        <CopyButton label="Copy summary" text={() => buildSummary(data)} />
      </div>
    </section>
  )
}
