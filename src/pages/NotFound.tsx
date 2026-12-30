import { Link } from 'react-router'
import { PageHead } from '@/components/PageHead'

export default function NotFound() {
  return (
    <>
      <PageHead title="Offside">
        <p>This page does not exist, or the match it belonged to has already kicked off.</p>
      </PageHead>
      <div className="wrap section button-row">
        <Link to="/" className="btn">Back to the start</Link>
        <Link to="/matches" className="btn btn-line">See the matches</Link>
      </div>
    </>
  )
}
