import type { FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { api } from '@/api'
import { Field } from '@/components/Form'
import { useAction } from '@/lib/hooks'
import { useToast } from '@/lib/toast'
import { AuthLayout } from './AuthLayout'

export default function Reset() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { busy, run } = useAction()

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password'))
    void run(async () => {
      await api.resetPassword(params.get('token') ?? '', password)
      toast('Password changed. Log in with the new one.')
      navigate('/login')
    })
  }

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={submit}>
        <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters." />
        <button className="btn btn-wide" disabled={busy}>Change password</button>
      </form>
    </AuthLayout>
  )
}
