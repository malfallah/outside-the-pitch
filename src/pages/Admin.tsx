import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '@/api'
import { Choice } from '@/components/Form'
import { PageHead } from '@/components/PageHead'
import { RequireUser } from '@/components/RequireUser'
import { clubs } from '@/lib/data'
import { longDate, money } from '@/lib/format'
import { useAction, useLoad } from '@/lib/hooks'
import { useMatches } from '@/lib/liveSeason'
import { useSession } from '@/lib/session'
import { useToast } from '@/lib/toast'

const tabs = { fans: 'Fans', products: 'Stock and prices', orders: 'Orders', results: 'Results', feedback: 'Feedback' }
type Tab = keyof typeof tabs

export default function Admin() {
  return <RequireUser role="admin">{() => <Dashboard />}</RequireUser>
}

function Dashboard() {
  const [tab, setTab] = useState<Tab>('fans')
  const { setUser } = useSession()
  const navigate = useNavigate()
  const signOut = async () => {
    await api.logout()
    setUser(null)
    navigate('/')
  }
  return (
    <>
      <PageHead title="Club office">
        <button type="button" className="btn btn-small btn-line" onClick={signOut}>Log out</button>
      </PageHead>
      <div className="wrap section">
        <Choice
          legend="Section" value={tab} onChange={setTab}
          options={(Object.entries(tabs) as [Tab, string][]).map(([value, label]) => ({ value, label }))}
        />
        {tab === 'fans' && <Fans />}
        {tab === 'products' && <Products />}
        {tab === 'orders' && <Orders />}
        {tab === 'results' && <Results />}
        {tab === 'feedback' && <FeedbackList />}
      </div>
    </>
  )
}

function Fans() {
  const { data, reload } = useLoad(api.admin.fans, 'fans')
  const [query, setQuery] = useState('')
  const [confirm, setConfirm] = useState<number | null>(null)
  const { busy, run } = useAction()
  const toast = useToast()
  const fans = data?.filter((f) => `${f.firstName} ${f.lastName} ${f.email}`.toLowerCase().includes(query.toLowerCase()))

  const save = (e: FormEvent<HTMLFormElement>, id: number) => {
    e.preventDefault()
    const points = Number(new FormData(e.currentTarget).get('points'))
    void run(async () => {
      await api.admin.updateFan(id, { points })
      toast('Points updated.')
      reload()
    })
  }
  const remove = (id: number) =>
    run(async () => {
      await api.admin.deleteFan(id)
      toast('Fan removed.')
      setConfirm(null)
      reload()
    })

  return (
    <>
      <div className="field admin-search">
        <label htmlFor="fan-search">Find a fan</label>
        <input id="fan-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="table-scroll">
        <table className="admin-fans">
          <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Points</th><th scope="col">Account</th></tr></thead>
          <tbody>
            {fans?.map((f) => (
              <tr key={f.id}>
                <th scope="row">{f.firstName} {f.lastName}</th>
                <td>{f.email}</td>
                <td>
                  <form className="cell-form" onSubmit={(e) => save(e, f.id)}>
                    <input name="points" type="number" min={0} defaultValue={f.points} aria-label={`Points for ${f.firstName}`} />
                    <button className="btn btn-small" disabled={busy}>Save</button>
                  </form>
                </td>
                <td>
                  {confirm === f.id ? (
                    <button type="button" className="btn btn-small btn-danger" disabled={busy} onClick={() => remove(f.id)}>Delete for good</button>
                  ) : (
                    <button type="button" className="btn btn-small btn-line" onClick={() => setConfirm(f.id)}>Delete</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {fans?.length === 0 && <p className="empty">Nobody matches that search.</p>}
    </>
  )
}

function Products() {
  const { data, reload } = useLoad(api.products, 'admin-products')
  const { busy, run } = useAction()
  const toast = useToast()
  const save = (e: FormEvent<HTMLFormElement>, id: string) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    void run(async () => {
      await api.admin.updateProduct(id, { price: Number(f.get('price')), stock: Number(f.get('stock')) })
      toast('Product updated.')
      reload()
    })
  }
  return (
    <ul className="admin-products">
      {data?.map((p) => (
        <li key={p.id}>
          <b>{p.name}</b>
          <form className="cell-form" onSubmit={(e) => save(e, p.id)}>
            <label>Price <input name="price" type="number" min={1} defaultValue={p.price} /></label>
            <label>Stock <input name="stock" type="number" min={0} defaultValue={p.stock} /></label>
            <button className="btn btn-small" disabled={busy}>Save</button>
          </form>
        </li>
      ))}
    </ul>
  )
}

function Orders() {
  const { data } = useLoad(api.admin.orders, 'admin-orders')
  if (data?.length === 0) return <p className="empty">No orders yet.</p>
  return (
    <ul className="orders">
      {data?.map((o) => (
        <li key={o.id}>
          <div className="order-head"><b>{o.fan}</b><span>{longDate(o.createdAt.slice(0, 10))}</span><b>{money(o.total)}</b></div>
          {o.lines.map((l, i) => <p key={i}>{l.qty} × {l.label}</p>)}
        </li>
      ))}
    </ul>
  )
}

function Results() {
  const matches = useMatches().filter((m) => !m.score).slice(0, 8)
  const { busy, run } = useAction()
  const toast = useToast()
  const settle = (e: FormEvent<HTMLFormElement>, id: string) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    void run(async () => {
      const winners = await api.admin.settle(id, [Number(f.get('home')), Number(f.get('away'))])
      toast(winners ? `${winners} exact ${winners === 1 ? 'prediction' : 'predictions'} paid out.` : 'Settled. Nobody had the exact score.')
    })
  }
  return (
    <>
      <p className="note">Enter a final score to pay out predictions. This cannot be undone.</p>
      <ul className="admin-products">
        {matches.map((m) => (
          <li key={m.id}>
            <b>{clubs[m.home].name} v {clubs[m.away].name}</b>
            <form className="cell-form" onSubmit={(e) => settle(e, m.id)}>
              <input name="home" type="number" min={0} max={20} required aria-label={`${clubs[m.home].name} goals`} />
              <input name="away" type="number" min={0} max={20} required aria-label={`${clubs[m.away].name} goals`} />
              <button className="btn btn-small" disabled={busy}>Settle</button>
            </form>
          </li>
        ))}
      </ul>
    </>
  )
}

function FeedbackList() {
  const { data } = useLoad(api.admin.feedback, 'admin-feedback')
  if (data?.length === 0) return <p className="empty">No messages yet.</p>
  return (
    <ul className="orders">
      {data?.map((f) => (
        <li key={f.id}>
          <div className="order-head"><b>{f.name}</b><span>{longDate(f.createdAt.slice(0, 10))}</span></div>
          <p>{f.message}</p>
        </li>
      ))}
    </ul>
  )
}
