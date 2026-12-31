import { Link } from 'react-router'
import { isDemo } from '@/api'
import { longDate } from '@/lib/format'
import { season } from '@/lib/data'

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <p className="footer-mark">Outside<br />the Pitch</p>
        <nav aria-label="Footer">
          <Link to="/matches">Matches</Link>
          <Link to="/tickets">Tickets</Link>
          <Link to="/shop">Shop</Link>
          <Link to="/quiz">Weekly quiz</Link>
          <Link to="/account">Your account</Link>
        </nav>
        <div className="footer-notes">
          <p>
            Football data provided by the <a href="https://www.football-data.org">Football-Data.org</a> API, last
            updated on {longDate(season.asOf)}. Older seasons from{' '}
            <a href="https://github.com/openfootball/football.json">openfootball</a>.
          </p>
          <p>
            Built by fans as a student project. Not connected to Real Madrid C.F. Crests belong to their clubs.
            {isDemo && ' Accounts, orders and points in this demo stay in your browser, and no payment is taken.'}
          </p>
        </div>
      </div>
    </footer>
  )
}
