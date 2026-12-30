import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useBag } from '@/lib/bag'
import { count } from '@/lib/format'
import { useSession } from '@/lib/session'

const links = [
  ['/matches', 'Matches'],
  ['/tickets', 'Tickets'],
  ['/squad', 'Squad'],
  ['/history', 'History'],
  ['/shop', 'Shop'],
  ['/news', 'News'],
]

export function Header() {
  const { user } = useSession()
  const bag = useBag()
  const { pathname } = useLocation()
  const [openAt, setOpenAt] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)
  // The menu closes by itself as soon as the route changes
  const open = openAt === pathname
  const overlay = pathname === '/' && !scrolled && !open

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenAt(null)
    window.addEventListener('keydown', onKey)
    document.body.classList.add('no-scroll')
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.classList.remove('no-scroll')
    }
  }, [open])

  return (
    <header className="header" data-overlay={overlay} data-open={open}>
      <div className="wrap header-row">
        <Link to="/" className="brand">
          <svg viewBox="0 0 46 34" aria-hidden="true">
            <rect x="2.5" y="2.5" width="41" height="29" rx="13" fill="none" stroke="currentColor" strokeWidth="5" />
            <rect x="13" y="11" width="20" height="12" rx="2" fill="var(--gold)" />
          </svg>
          Outside the Pitch
        </Link>
        <nav className="nav" id="site-nav" aria-label="Main">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} onClick={() => setOpenAt(null)}>{label}</NavLink>
          ))}
        </nav>
        <div className="header-actions">
          <Link to="/checkout" className="bag-link" aria-label={`Bag, ${bag.count} items`}>
            Bag{bag.count > 0 && <span className="bag-count">{bag.count}</span>}
          </Link>
          {user ? (
            <Link to={user.role === 'admin' ? '/admin' : '/account'} className="btn btn-small btn-gold">
              {user.role === 'admin' ? 'Admin' : `${count(user.points)} pts`}
            </Link>
          ) : (
            <Link to="/login" className="btn btn-small btn-gold">Log in</Link>
          )}
          <button
            type="button"
            className="menu-button"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpenAt(open ? null : pathname)}
          >
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>
    </header>
  )
}
