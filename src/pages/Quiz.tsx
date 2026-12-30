import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import challenges from '@data/challenges.json'
import { api } from '@/api'
import { PageHead } from '@/components/PageHead'
import { pricing } from '@/lib/data'
import { useAction, useLoad } from '@/lib/hooks'
import { isoWeek } from '@/lib/rules'
import { useSession } from '@/lib/session'

export default function Quiz() {
  const { user, refresh } = useSession()
  const [{ year, week }] = useState(() => isoWeek(new Date()))
  const { questions } = challenges[week - 1]
  const [answers, setAnswers] = useState<number[]>(() => JSON.parse(sessionStorage.getItem(`quiz-${year}-${week}`) ?? '[]'))
  const { data: result, reload } = useLoad(() => (user ? api.quizResult(year, week) : Promise.resolve(null)), `quiz:${user?.id}`)
  const { busy, run } = useAction()
  const step = answers.length

  // Kept for the session, so logging in halfway does not lose them
  useEffect(() => {
    sessionStorage.setItem(`quiz-${year}-${week}`, JSON.stringify(answers))
  }, [answers, year, week])

  const per = pricing.points.quizPerCorrect

  const submit = () =>
    run(async () => {
      await api.submitQuiz(year, week, answers)
      reload()
      await refresh()
    })

  return (
    <>
      <PageHead title="The weekly quiz">
        <p>Five questions from the results archive. {per} points for each right answer, one try a week.</p>
      </PageHead>
      <div className="wrap section quiz">
        {result ? (
          <div className="panel quiz-card">
            <h2>{result.correct} out of {questions.length}</h2>
            <p>You earned {result.points} points. The next quiz opens on Monday.</p>
            <ol className="quiz-review">
              {questions.map((q) => <li key={q.question}>{q.question} <b>{q.options[q.answer]}</b></li>)}
            </ol>
          </div>
        ) : step < questions.length ? (
          <div className="panel quiz-card" key={step}>
            <div className="quiz-progress" role="img" aria-label={`Question ${step + 1} of ${questions.length}`}>
              {questions.map((q, i) => <i key={q.question} data-done={i <= step} />)}
            </div>
            <h2>{questions[step].question}</h2>
            <div className="quiz-options">
              {questions[step].options.map((option, i) => (
                <button key={option} type="button" onClick={() => setAnswers([...answers, i])}>{option}</button>
              ))}
            </div>
            {step > 0 && <button type="button" className="link" onClick={() => setAnswers(answers.slice(0, -1))}>Change my last answer</button>}
          </div>
        ) : (
          <div className="panel quiz-card">
            <h2>All five answered</h2>
            {user ? (
              <>
                <p>Hand them in to see how you did.</p>
                <button type="button" className="btn" disabled={busy} onClick={submit}>Hand in my answers</button>
              </>
            ) : (
              <>
                <p>Log in to hand them in and collect your points.</p>
                <Link className="btn" to="/login" state={{ from: '/quiz' }}>Log in</Link>
              </>
            )}
            <button type="button" className="link" onClick={() => setAnswers([])}>Start again</button>
          </div>
        )}
      </div>
    </>
  )
}
