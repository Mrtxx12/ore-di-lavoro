// Modello completo di un mese: settimane, giorni, turni e totali.
// Usato sia dalla vista del mese sia dall'export PDF.

import { isWeekend, monthWeeks, type ISODate } from './dates'
import type { Shift } from './model'
import { splitDays, sumSplits, ZERO, type OvertimeRules, type Split } from './overtime'
import { shiftMinutes, toMinutes } from './time'

export interface DaySummary {
  date: ISODate
  inMonth: boolean
  weekend: boolean
  shifts: Shift[]
  split: Split
  places: string[]
  people: string[]
}

export interface WeekSummary {
  start: ISODate
  /** I 7 giorni lun→dom (anche fuori mese, per completezza). */
  days: DaySummary[]
  /** Solo i giorni del mese. */
  monthDays: DaySummary[]
  /** Totale dei soli giorni del mese. */
  total: Split
}

export interface MonthSummary {
  year: number
  month0: number
  weeks: WeekSummary[]
  total: Split
}

export function sortShifts(shifts: Shift[]): Shift[] {
  return [...shifts].sort((a, b) => toMinutes(a.start) - toMinutes(b.start) || a.createdAt - b.createdAt)
}

function uniq(list: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const s of list) {
    const t = s.trim()
    if (t && !seen.has(t.toLowerCase())) {
      seen.add(t.toLowerCase())
      out.push(t)
    }
  }
  return out
}

/**
 * @param shifts turni dell'intera griglia (settimane complete), così la soglia
 *               settimanale è corretta anche per le settimane a cavallo dei mesi.
 */
export function buildMonth(year: number, month0: number, shifts: Shift[], rules: OvertimeRules): MonthSummary {
  const byDate = new Map<ISODate, Shift[]>()
  for (const s of shifts) {
    const list = byDate.get(s.date) ?? []
    list.push(s)
    byDate.set(s.date, list)
  }
  const cal = monthWeeks(year, month0)
  const allDates = cal.flatMap((w) => w.days.map((d) => d.date))
  const minutes = (d: ISODate) => (byDate.get(d) ?? []).reduce((a, s) => a + shiftMinutes(s), 0)
  const splits = splitDays(allDates, minutes, rules)

  const weeks: WeekSummary[] = cal.map((w) => {
    const days: DaySummary[] = w.days.map(({ date, inMonth }) => {
      const dayShifts = sortShifts(byDate.get(date) ?? [])
      return {
        date,
        inMonth,
        weekend: isWeekend(date),
        shifts: dayShifts,
        split: splits.get(date) ?? ZERO,
        places: uniq(dayShifts.map((s) => s.place)),
        people: uniq(dayShifts.flatMap((s) => s.people)),
      }
    })
    const monthDays = days.filter((d) => d.inMonth)
    return { start: w.start, days, monthDays, total: sumSplits(monthDays.map((d) => d.split)) }
  })

  return { year, month0, weeks, total: sumSplits(weeks.map((w) => w.total)) }
}
