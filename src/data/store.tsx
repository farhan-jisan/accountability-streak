import { doc, getDocs, onSnapshot, query, where, type Query } from 'firebase/firestore'
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { addDays, today as localToday, weekStart } from '../logic/dates'
import type { Comment, Day, Exam, Goal, Member, Repeat, Task } from '../types'
import { dailyUpkeep, groupCol, setContext } from './actions'
import { db } from './firebase'
import { friendlyError, type Session } from './session'

export interface GroupData {
  today: Day
  groupName: string
  me: Member
  members: Member[]
  mine: Task[]
  /** Everyone's open tasks due up to today. */
  groupOpen: Task[]
  /** Everyone's tasks due today, whatever their status. */
  groupToday: Task[]
  exams: Exam[]
  repeats: Repeat[]
  goals: Goal[]
  challenges: Comment[]
  inviteLink: string
  ready: boolean
  error: string
}

const Context = createContext<GroupData | null>(null)

/** The current day, updated when it changes or the app comes back to the front. */
function useToday() {
  const [day, setDay] = useState(localToday)
  useEffect(() => {
    const check = () => setDay(localToday())
    const timer = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return day
}

/** Live results of a query. `rows` is null until the first answer arrives. */
function useLive<T>(make: () => Query, deps: unknown[], onError: (e: unknown) => void): T[] | null {
  const [rows, setRows] = useState<T[] | null>(null)
  useEffect(() => {
    let loaded = false
    return onSnapshot(
      make(),
      { includeMetadataChanges: true },
      (snap) => {
        // An offline start reports an empty cache, which must not count as having no tasks.
        if (!loaded && snap.metadata.fromCache) return setRows(null)
        loaded = true
        setRows(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as T))
      },
      onError,
    )
  }, deps)
  return rows
}

export function GroupProvider({ session, children }: { session: Session; children: ReactNode }) {
  const { uid, groupId: gid, name } = session
  setContext({ gid, uid, name })
  const today = useToday()
  const [error, setError] = useState('')
  const fail = (e: unknown) => {
    console.error(e)
    setError(friendlyError(e))
  }

  const [group, setGroup] = useState<{ name: string; inviteCode: string } | null>(null)
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'groups', gid),
        (snap) => setGroup((snap.data() as { name: string; inviteCode: string }) ?? null),
        fail,
      ),
    [gid],
  )

  const memberRows = useLive<Member & { id: string }>(() => query(groupCol('members')), [gid], fail)
  const recent = useLive<Task>(
    () => query(groupCol('tasks'), where('uid', '==', uid), where('originalDue', '>=', addDays(today, -60))),
    [gid, uid, today],
    fail,
  )
  const groupOpen = useLive<Task>(
    () => query(groupCol('tasks'), where('status', '==', 'open'), where('originalDue', '<=', today)),
    [gid, today],
    fail,
  )
  const groupToday = useLive<Task>(() => query(groupCol('tasks'), where('originalDue', '==', today)), [gid, today], fail)
  const exams = useLive<Exam>(() => query(groupCol('exams')), [gid], fail)
  const repeats = useLive<Repeat>(() => query(groupCol('repeats')), [gid], fail)
  const longGoals = useLive<Goal>(() => query(groupCol('goals'), where('type', '==', 'long')), [gid], fail)
  const weeklyGoals = useLive<Goal>(
    () => query(groupCol('goals'), where('weekStart', '>=', addDays(weekStart(today), -56))),
    [gid, today],
    fail,
  )
  const challenges = useLive<Comment>(() => query(groupCol('comments'), where('open', '==', true)), [gid], fail)

  const data = useMemo((): GroupData => {
    const members = (memberRows ?? []).map((m) => ({ ...m, uid: m.id }))
    const own = new Map((recent ?? []).map((t) => [t.id, t]))
    groupOpen?.filter((t) => t.uid === uid && !own.has(t.id)).forEach((t) => own.set(t.id, t))
    const me = members.find((m) => m.uid === uid)
    return {
      today,
      groupName: group?.name ?? '',
      me: me ?? { uid, name, streak: 0, streakThrough: null, recoveringSince: null },
      members,
      mine: [...own.values()],
      groupOpen: groupOpen ?? [],
      groupToday: groupToday ?? [],
      exams: exams ?? [],
      repeats: repeats ?? [],
      goals: [...(longGoals ?? []), ...(weeklyGoals ?? [])],
      challenges: challenges ?? [],
      inviteLink: group ? `${location.origin}/join/${gid}/${group.inviteCode}` : '',
      ready: Boolean(
        group && me && recent && groupOpen && groupToday && exams && repeats && longGoals && weeklyGoals && challenges,
      ),
      error,
    }
  }, [today, uid, gid, name, group, memberRows, recent, groupOpen, groupToday, exams, repeats, longGoals, weeklyGoals, challenges, error])

  const latest = useRef<GroupData | null>(null)
  useEffect(() => {
    latest.current = data
    return () => {
      latest.current = null
    }
  }, [data])

  const upkeepDay = useRef('')
  useEffect(() => {
    if (!data.ready || upkeepDay.current === today) return
    upkeepDay.current = today
    const run = async (triesLeft: number) => {
      const now = latest.current
      if (!now) return // Logged out meanwhile.
      try {
        await dailyUpkeep({
          ...now,
          exams: now.exams.filter((e) => e.uid === uid),
          repeats: now.repeats.filter((r) => r.uid === uid),
        })
      } catch (e) {
        // Another device may have just done the same work, which makes the server refuse ours.
        // By the next try its changes have arrived and there is nothing left to do.
        if (triesLeft > 0) return void setTimeout(run, 2000, triesLeft - 1)
        if (!latest.current) return
        upkeepDay.current = ''
        fail(e)
      }
    }
    run(2)
  }, [data.ready, today])

  return <Context.Provider value={data}>{children}</Context.Provider>
}

export function useGroupData() {
  const data = useContext(Context)
  if (!data) throw new Error('useGroupData must be used inside GroupProvider')
  return data
}

export function useComments(taskId: string): Comment[] {
  const [rows, setRows] = useState<Comment[]>([])
  useEffect(
    () =>
      onSnapshot(query(groupCol('comments'), where('taskId', '==', taskId)), (snap) =>
        setRows(
          snap.docs
            .map((d) => ({ ...(d.data({ serverTimestamps: 'estimate' }) as Comment & { createdAt: { toMillis(): number } }), id: d.id }))
            .sort((a, b) => a.createdAt.toMillis() - b.createdAt.toMillis()),
        ),
      ),
    [taskId],
  )
  return rows
}

/** One person's tasks from the last 14 days, newest first. */
export async function loadHistory(uid: string): Promise<Task[]> {
  const today = localToday()
  const snap = await getDocs(
    query(
      groupCol('tasks'),
      where('uid', '==', uid),
      where('originalDue', '>=', addDays(today, -14)),
      where('originalDue', '<=', today),
    ),
  )
  return snap.docs
    .map((d) => ({ ...(d.data() as Task), id: d.id }))
    .sort((a, b) => b.originalDue.localeCompare(a.originalDue))
}
