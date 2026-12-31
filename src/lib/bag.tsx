import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import type { CartItem } from '@/api'
import { parseSeat } from './seating'

interface Bag {
  items: CartItem[]
  count: number
  add: (item: CartItem) => void
  setQty: (item: CartItem, qty: number) => void
  clear: () => void
}

const KEY = 'outside-the-pitch:bag'
const BagContext = createContext<Bag | null>(null)

export const itemKey = (i: CartItem) =>
  i.kind === 'ticket' ? `t:${i.matchId}:${i.seat}` : `p:${i.id}:${i.option ?? ''}`

function read(): CartItem[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    // Tickets saved before seats had numbers cannot be sold any more
    return Array.isArray(saved) ? saved.filter((i) => i.kind !== 'ticket' || parseSeat(i.seat ?? '')) : []
  } catch {
    return []
  }
}

export function BagProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState(read)

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items))
  }, [items])

  const value = useMemo<Bag>(
    () => ({
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      add: (item) =>
        setItems((list) =>
          list.some((i) => itemKey(i) === itemKey(item))
            ? list.map((i) => (itemKey(i) === itemKey(item) ? ({ ...i, qty: i.qty + item.qty } as CartItem) : i))
            : [...list, item],
        ),
      setQty: (item, qty) =>
        setItems((list) =>
          list.map((i) => (itemKey(i) === itemKey(item) ? ({ ...i, qty } as CartItem) : i)).filter((i) => i.qty > 0),
        ),
      clear: () => setItems([]),
    }),
    [items],
  )
  return <BagContext value={value}>{children}</BagContext>
}

export function useBag() {
  const bag = useContext(BagContext)
  if (!bag) throw new Error('useBag needs a BagProvider')
  return bag
}
