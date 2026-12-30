import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { api, isDemo } from '@/api'
import { Field } from '@/components/Form'
import { useAction } from '@/lib/hooks'
import { AuthLayout } from './AuthLayout'

export default function Forgot() {
  const [sent, setSent] = useState<{ token: string | null } | null>(null)
  const { busy, run } = useAction()

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const email = String(new FormData(e.currentTarget).get('email'))
    void run(async () => setSent({ token: await api.forgotPassword(email) }))
  }

  return (
    <AuthLayout title="Reset your password">
      {sent ? (
        <>
          <p>If that email has an account, a reset link is on its way.</p>
          {isDemo && sent.token && (
            <div className="demo-box">
              <p>The demo cannot send email, so here is the link.</p>
              <Link className="btn btn-small" to={`/reset?token=${sent.token}`}>Choose a new password</Link>
            </div>
          )}
        </>
      ) : (
        <form onSubmit={submit}>
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <button className="btn btn-wide" disabled={busy}>Send me a link</button>
        </form>
      )}
      <p><Link to="/login">Back to log in</Link></p>
    </AuthLayout>
  )
}
