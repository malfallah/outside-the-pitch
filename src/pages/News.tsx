import { Link } from 'react-router'
import { PageHead } from '@/components/PageHead'
import { news } from '@/lib/data'
import { longDate } from '@/lib/format'

export default function News() {
  return (
    <>
      <PageHead title="News">
        <p>Short notes on what happened, with a link to who reported it.</p>
      </PageHead>
      <div className="wrap section articles">
        {news.map((n) => (
          <article key={n.title}>
            <p className="article-meta"><b>{n.tag}</b>{longDate(n.date)}</p>
            <div>
              <h2>{n.title}</h2>
              <p>{n.body}</p>
              <p className="article-links">
                <a href={n.url} target="_blank" rel="noreferrer">Read it at {n.source}</a>
                {n.match && <Link to={`/matches/${n.match}`}>Match page</Link>}
              </p>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
