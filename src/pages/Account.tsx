import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, type User } from '@/api'
import { Field } from '@/components/Form'
import { PageHead } from '@/components/PageHead'
import { RequireUser } from '@/components/RequireUser'
import { clubs, pricing, season } from '@/lib/data'
import { count, longDate, money } from '@/lib/format'
import { useAction, useLoad } from '@/lib/hooks'
import { useSession } from '@/lib/session'
import { useToast } from '@/lib/toast'

export default function Account() {
  return <RequireUser>{(user) => <AccountView user={user} />}</RequireUser>
}

function AccountView({ user }: { user: User }) {
  const { setUser } = useSession()
  const { data: orders } = useLoad(api.orders, `orders:${user.id}`)
  const { data: predictions } = useLoad(api.predictions, `predictions:${user.id}`)
  const { busy, run } = useAction()
  const toast = useToast()
  const navigate = useNavigate()
  const { redeemBlock, redeemValue } = pricing.points

  const saveProfile = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = (key: string) => String(f.get(key) ?? '').trim()
    void run(async () => {
      setUser(await api.updateProfile({
        firstName: text('firstName'), lastName: text('lastName'), phone: text('phone'), address: text('address'), bio: text('bio'),
      }))
      toast('Your details are saved.')
    })
  }
  const sendFeedback = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    void run(async () => {
      await api.sendFeedback(String(new FormData(form).get('message')))
      form.reset()
      toast('Thanks, we got your message.')
    })
  }
  const signOut = () =>
    run(async () => {
      await api.logout()
      setUser(null)
      navigate('/')
    })

  return (
    <>
      <PageHead title={`Hi, ${user.firstName}`}>
        <p>
          <strong>{count(user.points)} points</strong>, worth {money(Math.floor(user.points / redeemBlock) * redeemValue)} at the checkout.
        </p>
        <button type="button" className="btn btn-small btn-line" onClick={signOut}>Log out</button>
      </PageHead>
      <div className="wrap section split split-wide">
        <div>
          <section>
            <h2>Orders</h2>
            {orders?.length === 0 && <p className="empty">No orders yet. <Link to="/tickets">See what is on sale</Link>.</p>}
            <ul className="orders">
              {orders?.map((o) => (
                <li key={o.id}>
                  <div className="order-head"><b>Order {o.id}</b><span>{longDate(o.createdAt.slice(0, 10))}</span><b>{money(o.total)}</b></div>
                  {o.lines.map((l, i) => <p key={i}>{l.qty} × {l.label}</p>)}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2>Predictions</h2>
            {predictions?.length === 0 && <p className="empty">You have not called a score yet. <Link to="/matches">Pick a match</Link>.</p>}
            <ul className="meetings">
              {predictions?.map((p) => {
                const m = season.matches.find((x) => x.id === p.matchId)
                return m && (
                  <li key={p.matchId}>
                    <Link to={`/matches/${m.id}`}>{clubs[m.home].name} v {clubs[m.away].name}</Link>
                    <span>{p.awarded === null ? 'Waiting' : p.awarded ? `+${p.awarded}` : 'Missed'}</span>
                    <b>{p.guess[0]}–{p.guess[1]}</b>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
        <div>
          <form className="panel" onSubmit={saveProfile}>
            <h2>Your details</h2>
            <div className="field-pair">
              <Field label="First name" name="firstName" defaultValue={user.firstName} autoComplete="given-name" required maxLength={60} />
              <Field label="Last name" name="lastName" defaultValue={user.lastName} autoComplete="family-name" required maxLength={60} />
            </div>
            <Field label="Phone" name="phone" type="tel" defaultValue={user.phone} autoComplete="tel" maxLength={30} />
            <Field label="Address" name="address" defaultValue={user.address} autoComplete="street-address" maxLength={200} />
            <Field label="A line about you" name="bio" defaultValue={user.bio} maxLength={200} />
            <button className="btn" disabled={busy}>Save details</button>
          </form>
          <form className="panel" onSubmit={sendFeedback}>
            <h2>Tell us something</h2>
            <div className="field">
              <label htmlFor="message">What should we fix or build next?</label>
              <textarea id="message" name="message" rows={4} required maxLength={1000} />
            </div>
            <button className="btn" disabled={busy}>Send message</button>
          </form>
        </div>
      </div>
    </>
  )
}
