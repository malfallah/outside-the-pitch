import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { api, type CartItem, type Order } from '@/api'
import { Field, Stepper } from '@/components/Form'
import { PageHead } from '@/components/PageHead'
import { itemKey, useBag } from '@/lib/bag'
import { clubs, pricing, season } from '@/lib/data'
import { count, money, shortDate } from '@/lib/format'
import { useAction, useLoad } from '@/lib/hooks'
import { discountFor, priceOrder, redeemable, ticketPrice } from '@/lib/rules'
import { parseSeat, seatLabel } from '@/lib/seating'
import { useSession } from '@/lib/session'

export default function Checkout() {
  const bag = useBag()
  const { user, refresh } = useSession()
  const { data: products } = useLoad(api.products, 'products')
  const [usePoints, setUsePoints] = useState(false)
  const [order, setOrder] = useState<Order | null>(null)
  const { busy, run } = useAction()

  if (order) {
    return (
      <>
        <PageHead title="You’re all set">
          <p>Order {order.id} for {money(order.total)} is in your account.</p>
        </PageHead>
        <div className="wrap section">
          {order.pointsEarned > 0 && <p className="race-summary">You earned {order.pointsEarned} points on this order.</p>}
          <Link to="/account" className="btn">See your orders</Link>
        </div>
      </>
    )
  }

  const describe = (item: CartItem) => {
    if (item.kind === 'ticket') {
      const match = season.matches.find((m) => m.id === item.matchId)
      const seat = parseSeat(item.seat)
      if (!match || !seat) return null
      return {
        name: `Real Madrid v ${clubs[match.away].name}`,
        detail: `${shortDate(match.date)}, ${seatLabel(seat).toLowerCase()}`,
        price: ticketPrice(match.competition, seat.tier),
        max: 1,
      }
    }
    const product = products?.find((p) => p.id === item.id)
    return product && { name: product.name, detail: item.option ?? '', price: product.price, max: product.stock }
  }
  const lines = bag.items.flatMap((item) => {
    const info = describe(item)
    return info ? [{ item, ...info }] : []
  })
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.item.qty, 0)
  const balance = user?.points ?? 0
  const available = redeemable(subtotal, balance)
  const totals = priceOrder(subtotal, balance, usePoints)
  const ships = bag.items.some((i) => i.kind === 'product')

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const address = String(new FormData(e.currentTarget).get('address') ?? '')
    void run(async () => {
      const placed = await api.checkout({ items: bag.items, usePoints, address })
      bag.clear()
      setOrder(placed)
      window.scrollTo(0, 0)
      await refresh()
    })
  }

  return (
    <>
      <PageHead title="Your bag" />
      {bag.items.length === 0 ? (
        <div className="wrap section">
          <p className="empty">Nothing in here yet.</p>
          <div className="button-row"><Link to="/tickets" className="btn">Find a match</Link><Link to="/shop" className="btn btn-line">Visit the shop</Link></div>
        </div>
      ) : (
        <div className="wrap section split split-wide">
          <ul className="bag-list">
            {lines.map(({ item, name, detail, price, max }) => (
              <li key={itemKey(item)}>
                <div><b>{name}</b><span>{detail}</span></div>
                {item.kind === 'ticket' ? (
                  <button type="button" className="btn btn-small btn-line" aria-label={`Remove ${detail}`} onClick={() => bag.setQty(item, 0)}>Remove</button>
                ) : (
                  <Stepper label={name} value={item.qty} max={max} onChange={(qty) => bag.setQty(item, qty)} />
                )}
                <b className="bag-price">{money(price * item.qty)}</b>
              </li>
            ))}
          </ul>
          <form className="panel" onSubmit={submit}>
            <h2>Summary</h2>
            <dl className="totals">
              <div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
              {totals.discount > 0 && <div><dt>{totals.pointsUsed} points</dt><dd>−{money(totals.discount)}</dd></div>}
              <div className="total"><dt>Total</dt><dd>{money(totals.total)}</dd></div>
            </dl>
            {user && (available > 0 ? (
              <label className="check">
                <input type="checkbox" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} />
                Use {available} points for {money(discountFor(available))} off
              </label>
            ) : (
              <p className="note">You have {count(balance)} points. Every {pricing.points.redeemBlock} take {money(pricing.points.redeemValue)} off.</p>
            ))}
            {totals.pointsEarned > 0 && <p className="note">This order earns {totals.pointsEarned} points.</p>}
            {user ? (
              <>
                {ships && <Field label="Delivery address" name="address" defaultValue={user.address} autoComplete="street-address" required maxLength={200} />}
                <button className="btn btn-gold btn-wide" disabled={busy}>Place demo order</button>
                <p className="note">This is a demo shop. We never ask for a card, no money moves and nothing is shipped.</p>
              </>
            ) : (
              <Link className="btn btn-gold btn-wide" to="/login" state={{ from: '/checkout' }}>Log in to order</Link>
            )}
          </form>
        </div>
      )}
    </>
  )
}
