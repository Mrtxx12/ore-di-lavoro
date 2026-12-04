import { parseISO, weekdayMon0, type ISODate } from './dates'

export type DurationFormat = 'hm' | 'decimal'

export const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
export const WEEKDAYS_LONG = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']
export const MONTHS = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
]
export const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** 450 → "7h 30m", 480 → "8h", 45 → "45m", 0 → "0h". */
export function formatHM(min: number): string {
  const m = Math.round(min)
  const sign = m < 0 ? '−' : ''
  const a = Math.abs(m)
  const h = Math.floor(a / 60)
  const r = a % 60
  if (h === 0 && r === 0) return '0h'
  if (h === 0) return `${sign}${r}m`
  if (r === 0) return `${sign}${h}h`
  return `${sign}${h}h ${String(r).padStart(2, '0')}m`
}

/** 450 → "7,50" (ore decimali con virgola). */
export function formatDecimal(min: number): string {
  return (Math.round((min / 60) * 100) / 100).toFixed(2).replace('.', ',')
}

export function formatDuration(min: number, fmt: DurationFormat): string {
  return fmt === 'decimal' ? formatDecimal(min) : formatHM(min)
}

/** "Lun 7" */
export function dayLabel(iso: ISODate): string {
  return `${WEEKDAYS_SHORT[weekdayMon0(iso)]} ${parseISO(iso).getDate()}`
}

/** "Lunedì 7 dicembre 2026" */
export function longDate(iso: ISODate): string {
  const d = parseISO(iso)
  return `${WEEKDAYS_LONG[weekdayMon0(iso)]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** "07/12/2026" */
export function shortDate(iso: ISODate): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/** "Dicembre 2026" */
export function monthLabel(year: number, month0: number): string {
  return `${cap(MONTHS[month0])} ${year}`
}

/** "30 nov – 6 dic" oppure "7 – 13 dic" */
export function rangeLabel(from: ISODate, to: ISODate): string {
  const a = parseISO(from)
  const b = parseISO(to)
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} ${MONTHS_SHORT[b.getMonth()]}`
  return `${a.getDate()} ${MONTHS_SHORT[a.getMonth()]} – ${b.getDate()} ${MONTHS_SHORT[b.getMonth()]}`
}

export function dateTimeLabel(ts: number): string {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}
