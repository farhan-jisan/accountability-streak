import { useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { configured } from '../data/firebase'
import { useSession } from '../data/session'
import { GroupProvider } from '../data/store'
import { ErrorBoundary } from './ErrorBoundary'
import { ErrorToast } from './ErrorToast'
import { forgetInvite, pendingInvite } from './invite'
import { Join } from './Join'
import { Login } from './Login'
import { Shell } from './Shell'
import { showError } from './toast'

function Root() {
  const session = useSession()
  const [invite, setInvite] = useState(pendingInvite)
  const [joining, setJoining] = useState(false)

  function dropInvite() {
    forgetInvite()
    setInvite(null)
  }

  // Screens stay back until the server accepts, or the group's data would be refused.
  async function enter(write: () => Promise<void>) {
    setJoining(true)
    try {
      await write()
    } catch (error) {
      showError(error)
    } finally {
      setJoining(false)
    }
  }

  if (joining) return <p className="solo">Joining the group…</p>
  if (session.state === 'loading') return <p className="solo">Loading…</p>
  if (session.state === 'out') return <Login invited={invite !== null} />
  if (session.state === 'error')
    return (
      <main className="solo">
        <h1>Couldn't load your account</h1>
        <p>Check your connection, then reload.</p>
        <button type="button" className="primary" onClick={() => location.reload()}>
          Reload
        </button>
      </main>
    )
  if (session.state === 'nogroup') return <Join invite={invite} enter={enter} dropInvite={dropInvite} />

  return (
    <GroupProvider key={`${session.uid}/${session.groupId}`} session={session}>
      <Shell invite={invite} groupId={session.groupId} dropInvite={dropInvite} />
    </GroupProvider>
  )
}

export function App() {
  return (
    <ErrorBoundary>
      {configured ? (
        <BrowserRouter>
          <Root />
        </BrowserRouter>
      ) : (
        <main className="solo">
          <h1>Not set up yet</h1>
          <p>Add the Firebase settings to a .env file and build the app again. The README lists the steps.</p>
        </main>
      )}
      <ErrorToast />
    </ErrorBoundary>
  )
}
