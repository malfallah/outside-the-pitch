import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { api } from '@/api'
import { Field } from '@/components/Form'
import { useAction } from '@/lib/hooks'
import { useSession } from '@/lib/session'
import { AuthLayout } from './AuthLayout'

export default function Signup() {
  const { setUser } = useSession()
  const navigate = useNavigate()
  const { state } = useLocation()
  const { busy, run } = useAction()

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = (key: string) => String(f.get(key))
    void run(async () => {
      setUser(await api.register({
        firstName: text('firstName'), lastName: text('lastName'), email: text('email'), password: text('password'),
      }))
      navigate(state?.from ?? '/account', { replace: true })
    })
  }

  return (
    <AuthLayout title="Join the club">
      <form onSubmit={submit}>
        <div className="field-pair">
          <Field label="First name" name="firstName" autoComplete="given-name" required maxLength={60} />
          <Field label="Last name" name="lastName" autoComplete="family-name" required maxLength={60} />
        </div>
        <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={190} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters." />
        <button className="btn btn-wide" disabled={busy}>Create account</button>
      </form>
      <p>Already a member? <Link to="/login" state={state}>Log in</Link></p>
    </AuthLayout>
  )
}
