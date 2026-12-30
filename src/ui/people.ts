import { isOwed } from '../logic/carry'
import { advanceStreak } from '../logic/streak'
import type { GroupData } from '../data/store'
import type { Member } from '../types'

export function personStats(data: GroupData, member: Member) {
  const { today } = data
  const open = data.groupOpen.filter((t) => t.uid === member.uid)
  const dueToday = data.groupToday.filter((t) => t.uid === member.uid && t.status !== 'skipped')

  let streak: number
  if (member.uid === data.me.uid) {
    streak = advanceStreak({ streak: member.streak, through: member.streakThrough }, data.mine, today).shown
  } else {
    // Their app hasn't been opened since they missed something, so the saved streak is out of date.
    const broken = open.some(
      (t) => t.originalDue < today && (!member.streakThrough || t.originalDue > member.streakThrough),
    )
    streak = broken ? 0 : member.streak
  }

  return {
    done: dueToday.filter((t) => t.status === 'done').length,
    total: dueToday.length,
    owed: open.filter((t) => isOwed(t, today)).length,
    streak,
  }
}

export const friendsOf = (data: GroupData) =>
  data.members.filter((m) => m.uid !== data.me.uid).sort((a, b) => a.name.localeCompare(b.name))
