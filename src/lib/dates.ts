// Date "di calendario" come stringhe ISO locali "YYYY-MM-DD".
// Si usa sempre il costruttore locale new Date(y, m, d): nessun problema di fuso/ora legale.

export type ISODate = string

export function toISO(d: Date): ISODate {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISO(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, 12) // mezzogiorno: immune ai cambi d'ora
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISO(now)
}

export function addDays(iso: ISODate, n: number): ISODate {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

/** Giorno della settimana con lunedì = 0 … domenica = 6. */
export function weekdayMon0(iso: ISODate): number {
  return (parseISO(iso).getDay() + 6) % 7
}

export function isWeekend(iso: ISODate): boolean {
  return weekdayMon0(iso) >= 5
}

export function mondayOf(iso: ISODate): ISODate {
  return addDays(iso, -weekdayMon0(iso))
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate()
}

export function monthOf(iso: ISODate): { year: number; month0: number } {
  const [y, m] = iso.split('-').map(Number)
  return { year: y, month0: m - 1 }
}

export function isInMonth(iso: ISODate, year: number, month0: number): boolean {
  const m = monthOf(iso)
  return m.year === year && m.month0 === month0
}

export function addMonths(year: number, month0: number, n: number): { year: number; month0: number } {
  const total = year * 12 + month0 + n
  return { year: Math.floor(total / 12), month0: ((total % 12) + 12) % 12 }
}

export interface CalendarWeek {
  /** Lunedì della settimana (può essere nel mese precedente). */
  start: ISODate
  /** I 7 giorni lun→dom, con indicazione se appartengono al mese. */
  days: Array<{ date: ISODate; inMonth: boolean }>
}

/**
 * Settimane (lun–dom) che toccano il mese. La prima può iniziare nel mese
 * precedente, l'ultima finire nel successivo: i giorni fuori mese sono marcati.
 */
export function monthWeeks(year: number, month0: number): CalendarWeek[] {
  const first = toISO(new Date(year, month0, 1, 12))
  const last = toISO(new Date(year, month0, daysInMonth(year, month0), 12))
  const weeks: CalendarWeek[] = []
  let start = mondayOf(first)
  while (start <= last) {
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i)
      return { date, inMonth: isInMonth(date, year, month0) }
    })
    weeks.push({ start, days })
    start = addDays(start, 7)
  }
  return weeks
}

/** Primo e ultimo giorno della griglia (settimane complete) del mese. */
export function monthGridRange(year: number, month0: number): { from: ISODate; to: ISODate } {
  const w = monthWeeks(year, month0)
  return { from: w[0].start, to: addDays(w[w.length - 1].start, 6) }
}
