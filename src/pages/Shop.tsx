import { type FormEvent, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api, type Product } from '@/api'
import { Field } from '@/components/Form'
import { PageHead } from '@/components/PageHead'
import { ProductArt } from '@/components/ProductArt'
import { Shirt } from '@/components/Shirt'
import { useBag } from '@/lib/bag'
import { pricing, squad } from '@/lib/data'
import { money } from '@/lib/format'
import { useLoad } from '@/lib/hooks'
import { useToast } from '@/lib/toast'

export default function Shop() {
  const { data: products, error } = useLoad(api.products, 'products')
  const bag = useBag()
  const toast = useToast()
  const { spendBlock, spendReward } = pricing.points
  const shirt = products?.find((p) => p.id === 'shirt')

  const add = (product: Product) => {
    bag.add({ kind: 'product', id: product.id, qty: 1 })
    toast(`${product.name} added to your bag.`)
  }

  return (
    <>
      <PageHead title="Shop">
        <p>Spend {money(spendBlock)} in one order and get {spendReward} points back.</p>
      </PageHead>
      {error && <p className="wrap empty">{error}</p>}
      {shirt && <ShirtBuilder product={shirt} />}
      <div className="wrap section">
        <ul className="products">
          {products?.filter((p) => p.id !== 'shirt').map((p) => (
            <li key={p.id}>
              <div className="product-art"><ProductArt id={p.id} /></div>
              <h2>{p.name}</h2>
              <p>{p.blurb}</p>
              <div className="product-buy">
                <Price product={p} />
                <button type="button" className="btn btn-small" disabled={p.stock === 0} onClick={() => add(p)} aria-label={`Add ${p.name} to bag`}>
                  {p.stock === 0 ? 'Sold out' : 'Add to bag'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

function Price({ product }: { product: Product }) {
  return (
    <span className="price">
      <b>{money(product.price)}</b>
      {product.wasPrice && <s aria-label={`was ${money(product.wasPrice)}`}>{money(product.wasPrice)}</s>}
    </span>
  )
}

function ShirtBuilder({ product }: { product: Product }) {
  const [params] = useSearchParams()
  const [name, setName] = useState(params.get('name')?.slice(0, 12) ?? 'Your name')
  const [number, setNumber] = useState(params.get('number')?.replace(/\D/g, '').slice(0, 2) ?? '12')
  const bag = useBag()
  const toast = useToast()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    bag.add({ kind: 'product', id: product.id, qty: 1, option: `${name.trim()} ${number}`.trim() || undefined })
    toast('Shirt added to your bag.')
  }

  return (
    <section className="builder">
      <div className="wrap builder-grid">
        <div className="builder-shirt"><Shirt name={name} number={number} /></div>
        <form onSubmit={submit}>
          <h2>Put your name on it</h2>
          <p>{product.blurb}</p>
          <div className="builder-fields">
            <Field label="Name" value={name} maxLength={12} onChange={(e) => setName(e.target.value)} />
            <Field label="Number" value={number} inputMode="numeric" maxLength={2} onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))} />
          </div>
          <label className="inline-select">
            Or take a player’s
            <select
              value=""
              onChange={(e) => {
                const p = squad.find((x) => x.number === Number(e.target.value))!
                setName(p.shirt)
                setNumber(String(p.number))
              }}
            >
              <option value="" disabled>choose</option>
              {[...squad].sort((a, b) => a.number - b.number).map((p) => <option key={p.number} value={p.number}>{p.number} {p.shirt}</option>)}
            </select>
          </label>
          <div className="product-buy">
            <Price product={product} />
            <button className="btn btn-gold" disabled={product.stock === 0}>{product.stock === 0 ? 'Sold out' : 'Add shirt to bag'}</button>
          </div>
        </form>
      </div>
    </section>
  )
}
