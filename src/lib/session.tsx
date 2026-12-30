import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, type User } from '@/api'

interface Session {
  /** undefined while the first request is running */
  user: User | null | undefined
  setUser: (user: User | null) => void
  refresh: () => Promise<void>
}

const SessionContext = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const refresh = useCallback(() => api.me().then(setUser, () => setUser(null)), [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const value = useMemo(() => ({ user, setUser, refresh }), [user, refresh])
  return <SessionContext value={value}>{children}</SessionContext>
}

export function useSession() {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession needs a SessionProvider')
  return session
}
