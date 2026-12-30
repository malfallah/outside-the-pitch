const parse = (date: string) => new Date(`${date}T12:00:00Z`)
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const full = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const withYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' })
const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

export const shortDate = (date: string) => dayMonth.format(parse(date))
export const fullDate = (date: string) => full.format(parse(date))
/** Accepts YYYY-MM-DD or YYYY-MM. */
export const longDate = (date: string) =>
  date.length === 7 ? monthLabel(date) : withYear.format(parse(date))
export const monthLabel = (date: string) => monthYear.format(parse(`${date.slice(0, 7)}-15`))
export const dayName = (date: string) => weekday.format(parse(date))
export const money = (amount: number) => euro.format(amount)
export const count = (n: number) => n.toLocaleString('en-GB')

export function age(born: string, now = new Date()) {
  const [y, m, d] = born.split('-').map(Number)
  const hadBirthday = now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d)
  return now.getFullYear() - y - (hadBirthday ? 0 : 1)
}
