import { useEffect } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useGroupData } from '../data/store'
import { Goals } from './Goals'
import { Group } from './Group'
import { Import } from './Import'
import type { Invite } from './invite'
import { Plan } from './Plan'
import { Today } from './Today'

const TABS = [
  ['/', 'Today'],
  ['/plan', 'Plan'],
  ['/goals', 'Goals'],
  ['/group', 'Group'],
]

export function Shell({ invite, groupId, dropInvite }: { invite: Invite | null; groupId: string; dropInvite: () => void }) {
  const { ready, error } = useGroupData()
  const { pathname } = useLocation()
  const otherGroup = invite !== null && invite.gid !== groupId

  useEffect(() => {
    window.scrollTo(0, 0) // Not returned: newer browsers give back a promise, which React would call as cleanup.
  }, [pathname])
  useEffect(() => {
    if (ready && invite && !otherGroup) dropInvite()
  }, [ready, invite, otherGroup])

  return (
    <div className="shell">
      <nav className="tabs" aria-label="Main">
        {TABS.map(([to, label]) => (
          <NavLink key={to} to={to} end>
            {label}
          </NavLink>
        ))}
      </nav>
      <main className={pathname === '/' ? 'page wide' : 'page'}>
        {otherGroup && (
          <div className="notice">
            <p>You're already in a group. This version supports one group per person.</p>
            <button type="button" onClick={dropInvite}>
              OK
            </button>
          </div>
        )}
        {error && (
          <div className="notice" role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => location.reload()}>
              Reload
            </button>
          </div>
        )}
        {ready ? (
          <Routes>
            <Route path="/" element={<Today />} />
            <Route path="/plan" element={<Plan />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/group" element={<Group />} />
            <Route path="/import" element={<Import />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        ) : (
          !error && <p>Loading your plan…</p>
        )}
      </main>
    </div>
  )
}
