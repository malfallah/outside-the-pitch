import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { api, isDemo, type User } from '@/api'
import { DEMO_ADMIN } from '@/api/demo'
import { Field } from '@/components/Form'
import { useAction } from '@/lib/hooks'
import { useSession } from '@/lib/session'
import { AuthLayout } from './AuthLayout'

export default function Login() {
  const { setUser } = useSession()
  const navigate = useNavigate()
  const { state } = useLocation()
  const { busy, run } = useAction()

  const enter = (user: User) => {
    setUser(user)
    navigate(user.role === 'admin' ? '/admin' : (state?.from ?? '/account'), { replace: true })
  }
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    void run(async () => enter(await api.login(String(f.get('email')), String(f.get('password')))))
  }

  return (
    <AuthLayout title="Log in">
      <form onSubmit={submit}>
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <button className="btn btn-wide" disabled={busy}>Log in</button>
      </form>
      <p><Link to="/forgot">Forgot your password?</Link></p>
      <p>New here? <Link to="/signup" state={state}>Create an account</Link></p>
      {isDemo && (
        <div className="demo-box">
          <p>This demo keeps accounts in your browser. To look around the club office, use the demo admin.</p>
          <button type="button" className="btn btn-small btn-line" disabled={busy} onClick={() => run(async () => enter(await api.login(DEMO_ADMIN.email, DEMO_ADMIN.password)))}>
            Log in as admin
          </button>
        </div>
      )}
    </AuthLayout>
  )
}
