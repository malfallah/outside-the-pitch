import type { ReactNode } from 'react'
import { useTitle } from '@/lib/hooks'

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  useTitle(title)
  return (
    <div className="page-head">
      <div className="wrap">
        <h1>{title}</h1>
        {children && <div className="page-lead">{children}</div>}
      </div>
    </div>
  )
}
