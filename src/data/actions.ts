import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore'
import { examsToClose, planRecovery } from '../logic/carry'
import { today as localToday } from '../logic/dates'
import { spreadExam } from '../logic/exams'
import type { ImportItem } from '../logic/importer'
import { generateRepeats } from '../logic/repeat'
import { advanceStreak } from '../logic/streak'
import { weekStart } from '../logic/dates'
import type { Comment, Day, Exam, Goal, Member, NewTask, Repeat, Task } from '../types'
import { db } from './firebase'

let ctx = { gid: '', uid: '', name: '' }
export const setContext = (next: typeof ctx) => {
  ctx = next
}

export const groupCol = (name: string) => collection(db, 'groups', ctx.gid, name)
const ref = (col: string, id: string) => doc(db, 'groups', ctx.gid, col, id)
const newRef = (col: string) => doc(groupCol(col))

/** Local midnight at the start of the day; the security rules lock on this. */
function startOf(day: Day) {
  const [y, m, d] = day.split('-').map(Number)
  return Timestamp.fromDate(new Date(y, m - 1, d))
}

const taskDoc = ({ id: _id, ...task }: NewTask) => ({
  ...task,
  uid: ctx.uid,
  dueAt: startOf(task.originalDue),
  createdAt: serverTimestamp(),
  doneAt: null,
})

async function inBatches<T>(items: T[], write: (batch: WriteBatch, item: T) => void) {
  for (let i = 0; i < items.length; i += 400) {
    const batch = writeBatch(db)
    items.slice(i, i + 400).forEach((item) => write(batch, item))
    await batch.commit()
  }
}

const saveTasks = (tasks: NewTask[]) => inBatches(tasks, (b, t) => b.set(ref('tasks', t.id), taskDoc(t)))

/** Deletes open tasks after today for one exam or repeat. Returns the titles and IDs that stay. */
async function clearFuture(sourceId: string, today: Day) {
  const snap = await getDocs(query(groupCol('tasks'), where('uid', '==', ctx.uid), where('sourceId', '==', sourceId)))
  const all = snap.docs.map((d) => ({ ...(d.data() as Task), id: d.id }))
  const drop = all.filter((t) => t.originalDue > today && t.status === 'open')
  await inBatches(drop, (b, t) => b.delete(ref('tasks', t.id)))
  return new Set(all.filter((t) => !drop.includes(t)).map((t) => t.id))
}

// Tasks

export const setDone = (task: Task, done: boolean) =>
  updateDoc(
    ref('tasks', task.id),
    done
      ? { status: 'done', doneOn: localToday(), doneAt: serverTimestamp() }
      : { status: 'open', doneOn: null, doneAt: null },
  )

export async function addTask(title: string, day: Day, goalId: string | null) {
  const id = newRef('tasks').id
  await saveTasks([
    { id, title: title.trim(), kind: 'oneoff', originalDue: day, planDate: day, status: 'open', doneOn: null, sourceId: null, goalId },
  ])
}

export const removeTask = (task: Task) => deleteDoc(ref('tasks', task.id))

// Exams

export async function addExam(subject: string, date: Day, topics: string[]) {
  const exam: Exam = { id: newRef('exams').id, uid: ctx.uid, subject: subject.trim(), date, topics }
  const { tasks } = spreadExam(exam, localToday())
  const batch = writeBatch(db)
  const { id, ...data } = exam
  batch.set(ref('exams', id), data)
  tasks.forEach((t) => batch.set(ref('tasks', t.id), taskDoc(t)))
  await batch.commit()
}

export async function moveExam(exam: Exam, date: Day) {
  const today = localToday()
  const kept = await clearFuture(exam.id, today)
  const plan = spreadExam({ ...exam, date }, today, exam.topics.filter((_, i) => kept.has(`exam_${exam.id}_${i}`)))
  await updateDoc(ref('exams', exam.id), { date })
  await saveTasks(plan.tasks.filter((t) => !kept.has(t.id)))
}

export async function removeExam(exam: Exam) {
  await clearFuture(exam.id, localToday())
  await deleteDoc(ref('exams', exam.id))
}

// Classes and practice

export async function addRepeat(type: Repeat['type'], title: string, amount: string, weekdays: number[]) {
  const repeat: Repeat = {
    id: newRef('repeats').id,
    uid: ctx.uid,
    type,
    title: title.trim(),
    amount: amount.trim(),
    weekdays,
    pausedUntil: null,
    generatedThrough: null,
  }
  const { tasks, generatedThrough } = generateRepeats(repeat, localToday())
  const { id, ...data } = repeat
  const batch = writeBatch(db)
  batch.set(ref('repeats', id), { ...data, generatedThrough })
  tasks.forEach((t) => batch.set(ref('tasks', t.id), taskDoc(t)))
  await batch.commit()
}

/** Pauses through `until`, or resumes when it is null. */
export async function pauseRepeat(repeat: Repeat, until: Day | null) {
  const today = localToday()
  const kept = await clearFuture(repeat.id, today)
  const plan = generateRepeats({ ...repeat, pausedUntil: until, generatedThrough: today }, today)
  await saveTasks(plan.tasks.filter((t) => !kept.has(t.id)))
  await updateDoc(ref('repeats', repeat.id), { pausedUntil: until, generatedThrough: plan.generatedThrough })
}

export async function removeRepeat(repeat: Repeat) {
  // The repeat goes first so another device can't refill the days being cleared.
  await deleteDoc(ref('repeats', repeat.id))
  await clearFuture(repeat.id, localToday())
}

// Goals

export type GoalInput = Pick<Goal, 'type' | 'title' | 'category' | 'deadline' | 'parentId'>

export async function addGoal(goal: GoalInput) {
  const start = goal.type === 'weekly' ? weekStart(localToday()) : null
  const batch = writeBatch(db)
  batch.set(newRef('goals'), {
    ...goal,
    title: goal.title.trim(),
    category: goal.category.trim(),
    uid: ctx.uid,
    weekStart: start,
    weekStartAt: start ? startOf(start) : null,
    status: 'open',
    reason: '',
    createdAt: serverTimestamp(),
  })
  await batch.commit()
}

export const editGoal = (goal: Goal, title: string) => updateDoc(ref('goals', goal.id), { title: title.trim() })
export const removeGoal = (goal: Goal) => deleteDoc(ref('goals', goal.id))
export const checkIn = (goal: Goal, status: 'done' | 'missed', reason: string) =>
  updateDoc(ref('goals', goal.id), { status, reason: reason.trim() })

// Friends

export async function comment(task: Task, text: string, type: Comment['type']) {
  const batch = writeBatch(db)
  batch.set(newRef('comments'), {
    taskId: task.id,
    taskUid: task.uid,
    uid: ctx.uid,
    name: ctx.name,
    text: text.trim(),
    type,
    open: type === 'challenge',
    createdAt: serverTimestamp(),
  })
  if (task.uid === ctx.uid) {
    // Replying as the owner answers any open challenge.
    const open = await getDocs(query(groupCol('comments'), where('taskId', '==', task.id), where('open', '==', true)))
    open.docs.forEach((d) => batch.update(d.ref, { open: false }))
  }
  await batch.commit()
}

// Import

/** Adds each item separately, so one bad item doesn't lose the rest. Returns the keys that failed. */
export async function applyImport(items: ImportItem[]): Promise<string[]> {
  const failed: string[] = []
  for (const item of items) {
    try {
      if (item.type === 'exam') await addExam(item.title, item.date!, item.topics)
      else if (item.type === 'class' || item.type === 'practice')
        await addRepeat(item.type, item.title, item.amount, item.weekdays)
      else if (item.type === 'task') await addTask(item.title, item.date!, null)
      else
        await addGoal({
          type: item.type,
          title: item.title,
          category: item.category || 'Academics',
          deadline: item.type === 'long' ? item.date : null,
          parentId: null,
        })
    } catch (error) {
      console.error('Import item failed', error)
      failed.push(item.key)
    }
  }
  return failed
}

// Once a day

/** Closes past exams, runs recovery, tops up repeating tasks and saves the streak. */
export async function dailyUpkeep(data: { today: Day; me: Member; mine: Task[]; exams: Exam[]; repeats: Repeat[] }) {
  const { today, me } = data
  const closing = new Set(examsToClose(data.mine, data.exams, today))
  let tasks = data.mine.map((t): Task => (closing.has(t.id) ? { ...t, status: 'missed' } : t))

  const recovery = planRecovery(tasks, data.exams, today, me.recoveringSince)
  const skipping = new Set(recovery.skips)
  tasks = tasks.map((t): Task => (skipping.has(t.id) ? { ...t, status: 'skipped' } : t))
  const streak = advanceStreak({ streak: me.streak, through: me.streakThrough }, tasks, today)

  const changes: [string, Partial<Task>][] = [
    ...[...closing].map((id): [string, Partial<Task>] => [id, { status: 'missed' }]),
    ...recovery.skips.map((id): [string, Partial<Task>] => [id, { status: 'skipped' }]),
    ...recovery.moves.map((m): [string, Partial<Task>] => [m.id, { planDate: m.planDate }]),
  ]
  await inBatches(changes, (b, [id, change]) => b.update(ref('tasks', id), change))

  if (streak.streak !== me.streak || streak.through !== me.streakThrough || recovery.since !== me.recoveringSince) {
    await updateDoc(ref('members', ctx.uid), {
      streak: streak.streak,
      streakThrough: streak.through,
      recoveringSince: recovery.since,
    })
  }

  for (const repeat of data.repeats) {
    // The transaction re-reads generatedThrough, so a second device adds nothing.
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref('repeats', repeat.id))
      if (!snap.exists()) return
      const plan = generateRepeats({ ...(snap.data() as Repeat), id: repeat.id }, today)
      if (plan.generatedThrough === snap.data().generatedThrough) return
      plan.tasks.forEach((t) => tx.set(ref('tasks', t.id), taskDoc(t)))
      tx.update(snap.ref, { generatedThrough: plan.generatedThrough })
    })
  }
}
