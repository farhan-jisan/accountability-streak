import type { GroupData } from '../data/store'
import { countdown, shortDay } from './format'
import { personStats } from './people'

/** Plain text for the group chat. */
export function buildSummary(data: GroupData) {
  const { today } = data
  const lines = [`${data.groupName || 'Our group'}, ${shortDay(today)}`]
  for (const member of data.members) {
    const s = personStats(data, member)
    lines.push(`${member.name}: ${s.done} of ${s.total} done today, ${s.owed} owed, streak ${s.streak}`)
  }
  const exams = data.exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  if (exams.length) {
    lines.push('', 'Next exams')
    for (const exam of exams.slice(0, 6)) {
      const who = data.members.find((m) => m.uid === exam.uid)?.name ?? 'Someone'
      lines.push(`${who}: ${exam.subject}, ${shortDay(exam.date)} (${countdown(exam.date, today)})`)
    }
  }
  return lines.join('\n')
}
