import type { ReactNode } from 'react'
import { Shirt } from '@/components/Shirt'
import { useTitle } from '@/lib/hooks'

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  useTitle(title)
  return (
    <div className="auth">
      <div className="auth-art" aria-hidden="true"><Shirt name="You" number="12" /></div>
      <div className="auth-form">
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  )
}
