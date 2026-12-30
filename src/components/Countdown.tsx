import { useNow } from '@/lib/hooks'
import { timeUntil } from '@/lib/matches'

export function Countdown({ to }: { to: Date }) {
  const { days, hours, minutes, seconds } = timeUntil(to, useNow())
  const parts: [number, string][] = [[days, 'days'], [hours, 'hours'], [minutes, 'min'], [seconds, 'sec']]
  return (
    <div className="countdown" role="timer" aria-label={`${days} days, ${hours} hours and ${minutes} minutes to kick-off`}>
      {parts.map(([value, unit]) => (
        <span key={unit} aria-hidden="true">
          <b>{String(value).padStart(2, '0')}</b>
          {unit}
        </span>
      ))}
    </div>
  )
}
