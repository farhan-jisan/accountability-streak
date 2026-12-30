import { Link } from 'react-router-dom'
import { ExamSection } from './ExamSection'
import { RepeatSection } from './RepeatSection'

export function Plan() {
  return (
    <>
      <h1>Plan</h1>
      <p>
        Have a syllabus or a chat with an AI? <Link to="/import">Fill in your plan from it.</Link>
      </p>
      <ExamSection />
      <RepeatSection type="class" />
      <RepeatSection type="practice" />
    </>
  )
}
