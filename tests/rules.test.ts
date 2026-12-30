import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let env: RulesTestEnvironment

const CODE = 'invite-code-0123456789'
const G = 'groups/g1'
const HOUR = 3_600_000
const DAY = 24 * HOUR

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-accountability',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(() => env?.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await seed(G, { name: 'Study', inviteCode: CODE, createdBy: 'ann' })
  await seed(`${G}/members/ann`, member('Ann'))
  await seed(`${G}/members/bob`, member('Bob'))
})

const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore
const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore
const ref = (uid: string, path: string) => doc(as(uid), path)

async function seed(path: string, data: object) {
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore() as unknown as Firestore, path), data)
  })
}

/** 'YYYY-MM-DD' (UTC) n days from now. */
const day = (n = 0) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10)
const midnight = (d: string, offsetHours = 0) =>
  Timestamp.fromMillis(Date.parse(`${d}T00:00:00Z`) + offsetHours * HOUR)
const ago = (ms: number) => Timestamp.fromMillis(Date.now() - ms)
/** Monday of the week n weeks from now. */
const monday = (n = 0) => {
  const back = (new Date().getUTCDay() + 6) % 7
  return day(n * 7 - back)
}

function member(name: string, extra: object = {}) {
  return { name, joinCode: CODE, streak: 0, streakThrough: null, recoveringSince: null, ...extra }
}

/** A task as the client creates it, due n days from now. */
function newTask(n = 3, extra: object = {}) {
  return {
    uid: 'ann',
    title: 'Read chapter 1',
    kind: 'oneoff',
    originalDue: day(n),
    planDate: day(n),
    status: 'open',
    doneOn: null,
    sourceId: null,
    goalId: null,
    dueAt: midnight(day(n)),
    createdAt: serverTimestamp(),
    doneAt: null,
    ...extra,
  }
}
/** Seeded task, already past its typo grace. */
const oldTask = (n: number, extra: object = {}) => newTask(n, { createdAt: ago(10 * DAY), ...extra })
const done = (at: Timestamp) => ({ status: 'done', doneOn: day(), doneAt: at })
const finish = () => ({ status: 'done', doneOn: day(), doneAt: serverTimestamp() })
const undo = { status: 'open', doneOn: null, doneAt: null }

describe('users', () => {
  it('lets a person write and read their own doc', async () => {
    await assertSucceeds(setDoc(ref('ann', 'users/ann'), { name: 'Ann', groupId: null }))
    await assertSucceeds(getDoc(ref('ann', 'users/ann')))
  })
  it('denies everyone else', async () => {
    await seed('users/ann', { name: 'Ann', groupId: 'g1' })
    await assertFails(getDoc(ref('bob', 'users/ann')))
    await assertFails(setDoc(ref('bob', 'users/ann'), { name: 'x', groupId: null }))
    await assertFails(getDoc(doc(anon(), 'users/ann')))
  })
  it('denies garbage', async () => {
    await assertFails(setDoc(ref('ann', 'users/ann'), { name: 5, groupId: null }))
    await assertFails(setDoc(ref('ann', 'users/ann'), { name: 'Ann', groupId: null, admin: true }))
  })
})

describe('creating and joining a group', () => {
  function create(uid: string, over: { group?: object; code?: string } = {}) {
    const db = as(uid)
    const batch = writeBatch(db)
    batch.set(doc(db, 'groups/g2'), { name: 'New', inviteCode: CODE, createdBy: uid, ...over.group })
    batch.set(doc(db, `groups/g2/members/${uid}`), member('Cat', { joinCode: over.code ?? CODE }))
    batch.set(doc(db, `users/${uid}`), { name: 'Cat', groupId: 'g2' })
    return batch.commit()
  }
  function join(uid: string, code = CODE, as_ = uid) {
    const db = as(uid)
    const batch = writeBatch(db)
    batch.set(doc(db, `${G}/members/${as_}`), member('Cat', { joinCode: code }))
    batch.set(doc(db, `users/${uid}`), { name: 'Cat', groupId: 'g1' })
    return batch.commit()
  }

  it('allows the create batch', () => assertSucceeds(create('cat')))
  it('denies a short invite code', () =>
    assertFails(create('cat', { group: { inviteCode: 'short' }, code: 'short' })))
  it('denies creating in someone else’s name', () =>
    assertFails(create('cat', { group: { createdBy: 'ann' } })))
  it('denies a signed-out create', () =>
    assertFails(setDoc(doc(anon(), 'groups/g2'), { name: 'n', inviteCode: CODE, createdBy: 'x' })))
  it('allows the join batch, and reading afterwards', async () => {
    await assertFails(getDoc(ref('cat', G)))
    await assertSucceeds(join('cat'))
    await assertSucceeds(getDoc(ref('cat', G)))
  })
  it('denies a wrong invite code', () => assertFails(join('cat', 'wrong-code-0123456789')))
  it('denies adding someone else as a member', () => assertFails(join('cat', CODE, 'dan')))
  it('denies joining a group that does not exist', () =>
    assertFails(setDoc(ref('cat', 'groups/nope/members/cat'), member('Cat'))))
  it('denies joining with a non-zero garbage streak', () =>
    assertFails(setDoc(ref('cat', `${G}/members/cat`), member('Cat', { streak: 'many' }))))
})

describe('groups', () => {
  it('lets members read', () => assertSucceeds(getDoc(ref('bob', G))))
  it('denies outsiders', async () => {
    await assertFails(getDoc(ref('eve', G)))
    await assertFails(getDoc(doc(anon(), G)))
  })
  it('denies update and delete, even by the creator', async () => {
    await assertFails(updateDoc(ref('ann', G), { name: 'x' }))
    await assertFails(updateDoc(ref('ann', G), { inviteCode: 'another-code-0123456789' }))
    await assertFails(deleteDoc(ref('ann', G)))
  })
})

describe('members', () => {
  it('lets members read, not outsiders', async () => {
    await assertSucceeds(getDocs(collection(as('bob'), `${G}/members`)))
    await assertFails(getDocs(collection(as('eve'), `${G}/members`)))
  })
  it('lets a person update their own progress', () =>
    assertSucceeds(
      updateDoc(ref('ann', `${G}/members/ann`), {
        name: 'Annie',
        streak: 3,
        streakThrough: day(-1),
        recoveringSince: day(-2),
      }),
    ))
  it('denies updating a friend, the join code, or new fields', async () => {
    await assertFails(updateDoc(ref('bob', `${G}/members/ann`), { streak: 0 }))
    await assertFails(updateDoc(ref('ann', `${G}/members/ann`), { joinCode: 'x' }))
    await assertFails(updateDoc(ref('ann', `${G}/members/ann`), { admin: true }))
  })
  it('denies garbage values and deletes', async () => {
    await assertFails(updateDoc(ref('ann', `${G}/members/ann`), { name: { a: 1 } }))
    await assertFails(updateDoc(ref('ann', `${G}/members/ann`), { streak: -1 }))
    await assertFails(updateDoc(ref('ann', `${G}/members/ann`), { streakThrough: 'soon' }))
    await assertFails(deleteDoc(ref('ann', `${G}/members/ann`)))
  })
})

describe('tasks: read and create', () => {
  const T = `${G}/tasks/t1`

  it('lets members query the whole group', async () => {
    await seed(T, oldTask(-1))
    const tasks = collection(as('bob'), `${G}/tasks`)
    await assertSucceeds(getDocs(query(tasks, where('status', '==', 'open'), where('originalDue', '<=', day()))))
    await assertSucceeds(getDocs(query(tasks, where('originalDue', '==', day()))))
    await assertSucceeds(getDocs(query(tasks, where('uid', '==', 'ann'), where('originalDue', '>=', day(-60)))))
  })
  it('denies outsiders reading', async () => {
    await seed(T, oldTask(-1))
    await assertFails(getDoc(ref('eve', T)))
    await assertFails(getDocs(collection(as('eve'), `${G}/tasks`)))
  })
  it('allows the owner to create, at any time zone offset', async () => {
    await assertSucceeds(setDoc(ref('ann', T), newTask()))
    await assertSucceeds(setDoc(ref('ann', `${G}/tasks/t2`), newTask(3, { dueAt: midnight(day(3), -14) })))
    await assertSucceeds(setDoc(ref('ann', `${G}/tasks/t3`), newTask(3, { dueAt: midnight(day(3), 12) })))
  })
  it('allows a large batch of creates', () => {
    const db = as('ann')
    const batch = writeBatch(db)
    for (let i = 0; i < 100; i++) batch.set(doc(db, `${G}/tasks/b${i}`), newTask())
    return assertSucceeds(batch.commit())
  })
  it('denies creating for a friend or as an outsider', async () => {
    await assertFails(setDoc(ref('bob', T), newTask()))
    await assertFails(setDoc(ref('eve', T), newTask(3, { uid: 'eve' })))
  })
  it('denies faking dueAt', async () => {
    await assertFails(setDoc(ref('ann', T), newTask(-1, { dueAt: midnight(day(30)) })))
    await assertFails(setDoc(ref('ann', T), newTask(3, { dueAt: midnight(day(3), 15) })))
    await assertFails(setDoc(ref('ann', T), newTask(3, { dueAt: midnight(day(3), -15) })))
  })
  it('denies a faked createdAt or a status other than open', async () => {
    await assertFails(setDoc(ref('ann', T), newTask(3, { createdAt: ago(-DAY) })))
    await assertFails(setDoc(ref('ann', T), newTask(3, finish())))
  })
  it.each([
    ['empty title', { title: '' }],
    ['long title', { title: 'x'.repeat(201) }],
    ['non-string title', { title: 7 }],
    ['unknown kind', { kind: 'party' }],
    ['bad planDate', { planDate: 'tomorrow' }],
    ['impossible planDate', { planDate: '2027-02-30' }],
    ['numeric goalId', { goalId: 4 }],
    ['extra field', { id: 't1' }],
  ])('denies %s', (_, extra) => assertFails(setDoc(ref('ann', T), newTask(3, extra))))
  it('accepts a 200 character title', () =>
    assertSucceeds(setDoc(ref('ann', T), newTask(3, { title: 'x'.repeat(200) }))))
})

describe('tasks: before due and typo grace', () => {
  const T = `${G}/tasks/t1`

  it('lets the owner edit, move and delete a future task', async () => {
    await seed(T, oldTask(3))
    await assertSucceeds(updateDoc(ref('ann', T), { title: 'New title' }))
    await assertSucceeds(updateDoc(ref('ann', T), { originalDue: day(5), planDate: day(5), dueAt: midnight(day(5)) }))
    await assertSucceeds(deleteDoc(ref('ann', T)))
  })
  it('lets the owner fix or delete an overdue task just created', async () => {
    await seed(T, newTask(-2, { createdAt: ago(9 * 60_000) }))
    await assertSucceeds(updateDoc(ref('ann', T), { title: 'Fixed' }))
    await assertSucceeds(deleteDoc(ref('ann', T)))
  })
  it('ends the grace after 10 minutes', async () => {
    await seed(T, newTask(-2, { createdAt: ago(11 * 60_000) }))
    await assertFails(updateDoc(ref('ann', T), { title: 'Fixed' }))
    await assertFails(deleteDoc(ref('ann', T)))
  })
  it('denies editing or deleting a friend’s task', async () => {
    await seed(T, oldTask(3))
    await assertFails(updateDoc(ref('bob', T), { title: 'hacked' }))
    await assertFails(updateDoc(ref('bob', T), finish()))
    await assertFails(deleteDoc(ref('bob', T)))
  })
  it('keeps uid, createdAt, dueAt and doneAt honest', async () => {
    await seed(T, oldTask(3))
    await assertFails(updateDoc(ref('ann', T), { uid: 'bob' }))
    await assertFails(updateDoc(ref('ann', T), { createdAt: serverTimestamp() }))
    await assertFails(updateDoc(ref('ann', T), { dueAt: midnight(day(30)) }))
    await assertFails(updateDoc(ref('ann', T), { originalDue: day(9) }))
    await assertFails(updateDoc(ref('ann', T), done(ago(-30 * DAY))))
    await assertSucceeds(updateDoc(ref('ann', T), finish()))
    await assertSucceeds(updateDoc(ref('ann', T), undo))
  })
})

describe('tasks: once due', () => {
  const T = `${G}/tasks/t1`

  it('locks a task due today', async () => {
    await seed(T, oldTask(0))
    await assertFails(deleteDoc(ref('ann', T)))
  })
  it('denies deleting or rewriting an overdue task', async () => {
    await seed(T, oldTask(-2))
    await assertFails(deleteDoc(ref('ann', T)))
    await assertFails(updateDoc(ref('ann', T), { title: 'Easier' }))
    await assertFails(updateDoc(ref('ann', T), { originalDue: day(5), dueAt: midnight(day(5)) }))
    await assertFails(updateDoc(ref('ann', T), { dueAt: midnight(day(5)) }))
    await assertFails(updateDoc(ref('ann', T), { kind: 'practice' }))
    await assertFails(setDoc(ref('ann', T), newTask(3)))
  })
  it('lets the owner move planDate and mark done', async () => {
    await seed(T, oldTask(-2))
    await assertSucceeds(updateDoc(ref('ann', T), { planDate: day(1) }))
    await assertSucceeds(updateDoc(ref('ann', T), finish()))
  })
  it('needs doneAt to be now and doneOn to be a day', async () => {
    await seed(T, oldTask(-2))
    await assertFails(updateDoc(ref('ann', T), done(ago(2 * DAY))))
    await assertFails(updateDoc(ref('ann', T), { status: 'done', doneOn: null, doneAt: serverTimestamp() }))
    await assertFails(updateDoc(ref('ann', T), { status: 'done' }))
  })
  it('allows undo within 24 hours only', async () => {
    await seed(T, oldTask(-2, done(ago(23 * HOUR))))
    await assertSucceeds(updateDoc(ref('ann', T), undo))
    await seed(T, oldTask(-2, done(ago(25 * HOUR))))
    await assertFails(updateDoc(ref('ann', T), undo))
  })
  it('does not let done details be rewritten', async () => {
    await seed(T, oldTask(-2, done(ago(HOUR))))
    await assertFails(updateDoc(ref('ann', T), { doneOn: day(-2) }))
    await assertFails(updateDoc(ref('ann', T), { doneAt: serverTimestamp() }))
  })
  it.each(['exam', 'revision'])('lets %s tasks be missed, and keeps them so', async (kind) => {
    await seed(T, oldTask(-2, { kind }))
    await assertSucceeds(updateDoc(ref('ann', T), { status: 'missed' }))
    await assertFails(updateDoc(ref('ann', T), { status: 'open' }))
    await assertFails(updateDoc(ref('ann', T), finish()))
    await assertFails(updateDoc(ref('ann', T), { planDate: day(1) }))
  })
  it('lets only practice be skipped, finally', async () => {
    await seed(T, oldTask(-2, { kind: 'practice' }))
    await assertFails(updateDoc(ref('ann', T), { status: 'missed' }))
    await assertSucceeds(updateDoc(ref('ann', T), { status: 'skipped' }))
    await assertFails(updateDoc(ref('ann', T), { status: 'open' }))
  })
  it.each(['lecture', 'oneoff'])('denies skipping or missing %s', async (kind) => {
    await seed(T, oldTask(-2, { kind }))
    await assertFails(updateDoc(ref('ann', T), { status: 'skipped' }))
    await assertFails(updateDoc(ref('ann', T), { status: 'missed' }))
  })
})

describe.each([
  ['exams', { uid: 'ann', subject: 'Maths', date: day(9), topics: ['a', 'b'] }, 'subject'],
  [
    'repeats',
    { uid: 'ann', type: 'class', title: 'Physics', amount: '', weekdays: [0, 2], pausedUntil: null, generatedThrough: null },
    'title',
  ],
] as const)('%s', (name, data, label) => {
  const P = `${G}/${name}/x1`

  it('lets the owner create, update and delete', async () => {
    await assertSucceeds(setDoc(ref('ann', P), data))
    await assertSucceeds(updateDoc(ref('ann', P), { [label]: 'Changed' }))
    await assertSucceeds(deleteDoc(ref('ann', P)))
  })
  it('lets members read, not outsiders', async () => {
    await seed(P, data)
    await assertSucceeds(getDoc(ref('bob', P)))
    await assertFails(getDoc(ref('eve', P)))
  })
  it('denies friends writing and handing over ownership', async () => {
    await seed(P, data)
    await assertFails(updateDoc(ref('bob', P), { [label]: 'x' }))
    await assertFails(updateDoc(ref('bob', P), { uid: 'bob' }))
    await assertFails(deleteDoc(ref('bob', P)))
    await assertFails(updateDoc(ref('ann', P), { uid: 'bob' }))
    await assertFails(setDoc(ref('bob', `${G}/${name}/x2`), data))
  })
  it.runIf(name === 'exams')('checks every one of up to 100 topics', async () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`)
    for (const n of [0, 1, 10, 11, 100])
      await assertSucceeds(setDoc(ref('ann', `${G}/exams/n${n}`), { ...data, topics: many(n) }))
    await assertFails(setDoc(ref('ann', P), { ...data, topics: many(101) }))
    for (const i of [0, 9, 10, 55, 99]) {
      const topics: unknown[] = many(100)
      topics[i] = 3
      await assertFails(setDoc(ref('ann', P), { ...data, topics }))
    }
  })
  it('denies garbage', async () => {
    await assertFails(setDoc(ref('ann', P), { ...data, [label]: '' }))
    await assertFails(setDoc(ref('ann', P), { ...data, [label]: 'x'.repeat(201) }))
    await assertFails(setDoc(ref('ann', P), { ...data, extra: 1 }))
    const bad =
      name === 'exams'
        ? [{ topics: 'a' }, { topics: [{ a: 1 }] }, { topics: ['a', 3] }, { topics: ['a', null] }, { topics: ['a', true] }, { date: 'soon' }]
        : [{ weekdays: [7] }, { weekdays: 'Mon' }, { type: 'party' }, { amount: 3 }, { pausedUntil: 'x' }]
    for (const b of bad) await assertFails(setDoc(ref('ann', P), { ...data, ...b }))
  })
})

describe('goals', () => {
  const P = `${G}/goals/g1`
  const long = {
    uid: 'ann',
    type: 'long',
    title: 'Pass',
    category: 'Study',
    deadline: day(90),
    weekStart: null,
    parentId: null,
    status: 'open',
    reason: '',
  }
  const weekly = (week = 0, extra: object = {}) => ({
    ...long,
    type: 'weekly',
    title: 'Three chapters',
    deadline: null,
    weekStart: monday(week),
    weekStartAt: midnight(monday(week)),
    createdAt: serverTimestamp(),
    ...extra,
  })
  const oldWeekly = (week: number, extra: object = {}) => weekly(week, { createdAt: ago(20 * DAY), ...extra })

  it('lets members read, not outsiders', async () => {
    await seed(P, long)
    await assertSucceeds(getDoc(ref('bob', P)))
    await assertFails(getDoc(ref('eve', P)))
  })
  it('lets the owner write long-term goals', async () => {
    await assertSucceeds(setDoc(ref('ann', P), long))
    await assertSucceeds(updateDoc(ref('ann', P), { title: 'Pass well', status: 'done' }))
    await assertSucceeds(deleteDoc(ref('ann', P)))
  })
  it('denies friends writing', async () => {
    await seed(P, long)
    await assertFails(updateDoc(ref('bob', P), { title: 'x' }))
    await assertFails(deleteDoc(ref('bob', P)))
    await assertFails(setDoc(ref('bob', `${G}/goals/g2`), weekly()))
  })
  it('always lets the owner add an open weekly goal', async () => {
    await assertSucceeds(setDoc(ref('ann', P), weekly(-3)))
    await assertSucceeds(setDoc(ref('ann', `${G}/goals/g2`), weekly(1)))
  })
  it('denies a new weekly goal that is already closed, forged or garbage', async () => {
    const bad = [
      { status: 'done' },
      { createdAt: ago(-DAY) },
      { weekStartAt: midnight(monday(4)) },
      { weekStartAt: null },
      { weekStart: day(((8 - new Date().getUTCDay()) % 7) + 1), weekStartAt: midnight(day(((8 - new Date().getUTCDay()) % 7) + 1)) },
      { title: '' },
      { title: 'x'.repeat(201) },
      { reason: 4 },
    ]
    for (const b of bad) await assertFails(setDoc(ref('ann', P), weekly(0, b)))
  })
  it('lets an unstarted week be edited and deleted', async () => {
    await seed(P, oldWeekly(1))
    await assertSucceeds(updateDoc(ref('ann', P), { title: 'x' }))
    await assertSucceeds(deleteDoc(ref('ann', P)))
  })
  it('allows the typo grace on a locked week', async () => {
    await seed(P, weekly(-1, { createdAt: ago(9 * 60_000) }))
    await assertSucceeds(updateDoc(ref('ann', P), { title: 'x' }))
    await assertSucceeds(deleteDoc(ref('ann', P)))
  })
  it('locks edits and deletes after Monday', async () => {
    await seed(P, oldWeekly(-1))
    await assertFails(updateDoc(ref('ann', P), { title: 'Easier' }))
    await assertFails(updateDoc(ref('ann', P), { weekStart: monday(2), weekStartAt: midnight(monday(2)) }))
    await assertFails(updateDoc(ref('ann', P), { type: 'long', weekStartAt: null }))
    await assertFails(setDoc(ref('ann', P), long))
    await assertFails(deleteDoc(ref('ann', P)))
  })
  it('allows the check-in from six days in', async () => {
    await seed(P, oldWeekly(-1))
    await assertSucceeds(updateDoc(ref('ann', P), { status: 'done' }))
    await seed(P, oldWeekly(-1))
    await assertSucceeds(updateDoc(ref('ann', P), { status: 'missed', reason: 'Ill' }))
    await assertFails(updateDoc(ref('ann', P), { status: 'open' }))
  })
  it('does not let a submitted check-in be changed', async () => {
    await seed(P, oldWeekly(-1, { status: 'missed', reason: 'Ill' }))
    await assertFails(updateDoc(ref('ann', P), { status: 'done' }))
    await assertFails(updateDoc(ref('ann', P), { reason: 'Other' }))
  })
  it('needs a reason for a miss', async () => {
    await seed(P, oldWeekly(-1))
    await assertFails(updateDoc(ref('ann', P), { status: 'missed' }))
    await assertFails(updateDoc(ref('ann', P), { status: 'missed', reason: '   ' }))
  })
  it('denies an early check-in', async () => {
    // started two days ago: locked, but Sunday has not come
    const start = day(-2)
    await seed(P, oldWeekly(0, { weekStart: start, weekStartAt: ago(2 * DAY) }))
    await assertFails(updateDoc(ref('ann', P), { status: 'done' }))
  })
})

describe('comments', () => {
  const P = `${G}/comments/c1`
  const comment = (extra: object = {}) => ({
    taskId: 't1',
    taskUid: 'ann',
    uid: 'bob',
    name: 'Bob',
    text: 'Really?',
    type: 'challenge',
    open: true,
    ...extra,
  })
  beforeEach(() => seed(`${G}/tasks/t1`, oldTask(-1)))

  it('lets members create and read', async () => {
    await assertSucceeds(setDoc(ref('bob', P), comment()))
    await assertSucceeds(getDocs(query(collection(as('ann'), `${G}/comments`), where('taskId', '==', 't1'))))
    await assertSucceeds(setDoc(ref('bob', `${G}/comments/c2`), comment({ text: 'x'.repeat(500) })))
  })
  it('denies outsiders', async () => {
    await assertFails(setDoc(ref('eve', P), comment({ uid: 'eve', name: 'Eve' })))
    await seed(P, comment())
    await assertFails(getDoc(ref('eve', P)))
  })
  it('denies forged or garbage comments', async () => {
    const bad = [
      { uid: 'ann' },
      { name: 'Ann' },
      { taskUid: 'bob' },
      { taskId: 'missing' },
      { text: '' },
      { text: 'x'.repeat(501) },
      { text: 5 },
      { type: 'shout' },
      { open: 'yes' },
    ]
    for (const b of bad) await assertFails(setDoc(ref('bob', P), comment(b)))
  })
  it('lets only the task owner close it', async () => {
    await seed(P, comment())
    await assertFails(updateDoc(ref('bob', P), { open: false }))
    await assertFails(updateDoc(ref('ann', P), { text: 'fine' }))
    await assertSucceeds(updateDoc(ref('ann', P), { open: false }))
    await assertFails(updateDoc(ref('ann', P), { open: true }))
  })
  it('denies deletes', async () => {
    await seed(P, comment())
    await assertFails(deleteDoc(ref('ann', P)))
    await assertFails(deleteDoc(ref('bob', P)))
  })
})

describe('everything else', () => {
  it('is denied', async () => {
    await assertFails(setDoc(ref('ann', 'other/x'), { a: 1 }))
    await assertFails(getDoc(ref('ann', 'other/x')))
    await assertFails(setDoc(ref('ann', `${G}/secrets/x`), { a: 1 }))
  })
})
