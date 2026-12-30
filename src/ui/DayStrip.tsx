import { addDays, diffDays } from '../logic/dates'
import type { Day, Exam, Task } from '../types'
import { countdown, dayNumber, plural, shortDay, weekdayLetter } from './format'

/** My tasks per day up to the next exam, to show whether work is spread out or piled up. */
export function DayStrip({ tasks, exam, today }: { tasks: Task[]; exam: Exam | undefined; today: Day }) {
  const length = exam ? Math.min(diffDays(today, exam.date) + 1, 14) : 7
  const days = Array.from({ length }, (_, i) => addDays(today, i))
  const counts = days.map(
    (day) =>
      tasks.filter((t) => {
        if (t.status === 'done') return day === today && t.doneOn === today
        if (t.status !== 'open') return false
        // Anything already overdue is work for today.
        return (t.planDate < today ? today : t.planDate) === day
      }).length,
  )
  const max = Math.max(4, ...counts)

  return (
    <figure className="strip">
      <figcaption>
        {exam ? `${exam.subject} exam ${countdown(exam.date, today)}, ${shortDay(exam.date)}` : 'Your next seven days'}
      </figcaption>
      <ol aria-hidden="true">
        {days.map((day, i) => (
          <li key={day} className={[day === today && 'now', day === exam?.date && 'exam'].filter(Boolean).join(' ')}>
            <span className="count">{counts[i] || ''}</span>
            <span className="bar" style={{ height: `${(counts[i] / max) * 56}px` }} />
            <span>{weekdayLetter(day)}</span>
            <span className="date">{dayNumber(day)}</span>
          </li>
        ))}
      </ol>
      <p className="sr-only">
        Tasks per day.{' '}
        {days
          .map((day, i) => `${day === today ? 'Today' : shortDay(day)}: ${plural(counts[i], 'task')}${day === exam?.date ? ', exam day' : ''}`)
          .join('. ')}
        .
      </p>
    </figure>
  )
}
