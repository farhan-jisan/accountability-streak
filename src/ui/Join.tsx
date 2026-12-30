import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { createGroup, joinGroup, logOut } from '../data/session'
import { Field, FormError } from './forms'
import { readInvite, type Invite } from './invite'
import { showError } from './toast'

interface Props {
  invite: Invite | null
  enter: (write: () => Promise<void>) => void
  dropInvite: () => void
}

export function Join({ invite, enter, dropInvite }: Props) {
  const navigate = useNavigate()
  const [link, setLink] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  function join({ gid, code }: Invite) {
    navigate('/', { replace: true })
    enter(() => joinGroup(gid, code))
  }

  function submitLink(e: FormEvent) {
    e.preventDefault()
    const found = readInvite(link)
    if (!found) return setError("That isn't an invite link. Ask your friend to copy it again from the Group tab.")
    join(found)
  }

  function submitName(e: FormEvent) {
    e.preventDefault()
    navigate('/', { replace: true })
    enter(() => createGroup(name))
  }

  return (
    <main className="solo">
      {invite ? (
        <>
          <h1>Join your friends</h1>
          <p>They'll see your tasks, goals and missed days, and you'll see theirs.</p>
          <div className="row">
            <button type="button" className="primary" onClick={() => join(invite)}>
              Join group
            </button>
            <button type="button" onClick={dropInvite}>
              Not now
            </button>
          </div>
        </>
      ) : (
        <>
          <h1>Find your group</h1>
          <form className="stack" onSubmit={submitLink}>
            <Field label="Invite link from a friend">
              <input inputMode="url" autoCapitalize="none" required value={link} onChange={(e) => setLink(e.target.value)} />
            </Field>
            <FormError message={error} />
            <button type="submit" className="primary">
              Join group
            </button>
          </form>
          <form className="stack" onSubmit={submitName}>
            <h2>Or start a new one</h2>
            <Field label="Group name">
              <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <button type="submit">Create group</button>
          </form>
        </>
      )}
      <button type="button" className="link" onClick={() => logOut().catch(showError)}>
        Log out
      </button>
    </main>
  )
}
