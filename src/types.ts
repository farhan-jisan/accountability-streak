/** Local calendar day, 'YYYY-MM-DD'. */
export type Day = string
export type Kind = 'exam' | 'revision' | 'lecture' | 'practice' | 'oneoff'
export type Status = 'open' | 'done' | 'missed' | 'skipped'

export interface Task {
  id: string
  uid: string
  title: string
  kind: Kind
  originalDue: Day
  planDate: Day
  status: Status
  doneOn: Day | null
  sourceId: string | null
  goalId: string | null
}
export type NewTask = Omit<Task, 'uid'>

export interface Exam {
  id: string
  uid: string
  subject: string
  date: Day
  topics: string[]
}

/** A class or practice that repeats weekly. Weekday 0 is Monday. */
export interface Repeat {
  id: string
  uid: string
  type: 'class' | 'practice'
  title: string
  amount: string
  weekdays: number[]
  pausedUntil: Day | null
  generatedThrough: Day | null
}

export interface Goal {
  id: string
  uid: string
  type: 'weekly' | 'long'
  title: string
  category: string
  deadline: Day | null
  weekStart: Day | null
  parentId: string | null
  status: 'open' | 'done' | 'missed'
  reason: string
}

export interface Member {
  uid: string
  name: string
  streak: number
  streakThrough: Day | null
  recoveringSince: Day | null
}

export interface Comment {
  id: string
  taskId: string
  taskUid: string
  uid: string
  name: string
  text: string
  type: 'comment' | 'challenge'
  open: boolean
}
