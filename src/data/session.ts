import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { collection, doc, onSnapshot, setDoc, writeBatch } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { auth, db } from './firebase'

export interface Session {
  state: 'loading' | 'out' | 'nogroup' | 'in' | 'error'
  uid: string
  name: string
  groupId: string
}

const persist = (remember: boolean) =>
  setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence)

export async function signUp(name: string, email: string, password: string, remember: boolean) {
  await persist(remember)
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password)
  await updateProfile(user, { displayName: name.trim() })
  await setDoc(doc(db, 'users', user.uid), { name: name.trim(), groupId: null })
}

export async function logIn(email: string, password: string, remember: boolean) {
  await persist(remember)
  await signInWithEmailAndPassword(auth, email.trim(), password)
}

export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email.trim())
export const logOut = () => signOut(auth)

function me() {
  const user = auth.currentUser
  if (!user) throw new Error('You are signed out. Log in and try again.')
  return { uid: user.uid, name: user.displayName || 'Friend' }
}

const newMember = (name: string, joinCode: string) => ({
  name,
  joinCode,
  streak: 0,
  streakThrough: null,
  recoveringSince: null,
})

export async function createGroup(groupName: string) {
  const { uid, name } = me()
  const group = doc(collection(db, 'groups'))
  const inviteCode = crypto.randomUUID().replaceAll('-', '')
  const batch = writeBatch(db)
  batch.set(group, { name: groupName.trim(), inviteCode, createdBy: uid })
  batch.set(doc(group, 'members', uid), newMember(name, inviteCode))
  batch.set(doc(db, 'users', uid), { name, groupId: group.id })
  await batch.commit()
}

export async function joinGroup(gid: string, code: string) {
  const { uid, name } = me()
  const batch = writeBatch(db)
  batch.set(doc(db, 'groups', gid, 'members', uid), newMember(name, code))
  batch.set(doc(db, 'users', uid), { name, groupId: gid })
  await batch.commit()
}

export function useSession(): Session {
  const [session, setSession] = useState<Session>({ state: 'loading', uid: '', name: '', groupId: '' })
  useEffect(() => {
    let stopProfile = () => {}
    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopProfile()
      stopProfile = () => {}
      if (!user) return setSession({ state: 'out', uid: '', name: '', groupId: '' })
      const base = { uid: user.uid, groupId: '' }
      stopProfile = onSnapshot(
        doc(db, 'users', user.uid),
        { includeMetadataChanges: true },
        (snap) => {
          // Wait for the server: before it accepts a join, reading the group is denied.
          if (snap.metadata.hasPendingWrites || (snap.metadata.fromCache && !snap.exists())) return
          const groupId: string = snap.data()?.groupId ?? ''
          const name: string = snap.data()?.name ?? user.displayName ?? 'Friend'
          setSession({ uid: user.uid, name, groupId, state: groupId ? 'in' : 'nogroup' })
        },
        () => setSession({ ...base, name: user.displayName ?? '', state: 'error' }),
      )
    })
    return () => {
      stopAuth()
      stopProfile()
    }
  }, [])
  return session
}

/** Turns Firebase error codes into sentences people can act on. */
export function friendlyError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? ''
  const messages: Record<string, string> = {
    'auth/email-already-in-use': 'That email already has an account. Log in instead.',
    'auth/invalid-credential': 'That email and password don’t match.',
    'auth/wrong-password': 'That email and password don’t match.',
    'auth/user-not-found': 'That email and password don’t match.',
    'auth/invalid-email': 'That email address doesn’t look right.',
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/network-request-failed': 'You seem to be offline. Check your connection and try again.',
    'permission-denied': 'That isn’t allowed. The item may be locked, or the invite link may be wrong.',
    'failed-precondition': 'The database is still being set up. Wait a few minutes, then reload.',
    unavailable: 'You seem to be offline. Check your connection and try again.',
    'resource-exhausted': 'The free daily limit was reached. It resets within a day.',
  }
  return messages[code] ?? (code ? 'Something went wrong. Try again.' : (error as Error)?.message || 'Something went wrong. Try again.')
}
