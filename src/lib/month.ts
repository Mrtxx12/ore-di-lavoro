// Modello completo di un mese: settimane, giorni, turni e totali.
// Usato sia dalla vista del mese sia dall'export PDF.

import { isWeekend, monthWeeks, type ISODate } from './dates'
import type { Shift } from './model'
import { normalize, uniqueNames } from './suggest'
import { shiftMinutes, toMinutes } from './time'

/** Un luogo con le persone che c'erano (nei turni di quel giorno in quel luogo). */
export interface PlaceGroup {
  /** Stringa vuota = turni senza luogo. */
  place: string
  people: string[]
}

export interface DaySummary {
  date: ISODate
  inMonth: boolean
  weekend: boolean
  shifts: Shift[]
  minutes: number
  groups: PlaceGroup[]
}

export interface WeekSummary {
  start: ISODate
  /** I 7 giorni lun→dom (anche fuori mese, per completezza). */
  days: DaySummary[]
  /** Solo i giorni del mese. */
  monthDays: DaySummary[]
  /** Totale dei soli giorni del mese. */
  minutes: number
}

export interface MonthSummary {
  year: number
  month0: number
  weeks: WeekSummary[]
  minutes: number
}

export function sortShifts(shifts: Shift[]): Shift[] {
  return [...shifts].sort((a, b) => toMinutes(a.start) - toMinutes(b.start) || a.createdAt - b.createdAt)
}

/**
 * Raggruppa le persone per luogo, nell'ordine dei turni. Lo stesso luogo in più turni
 * diventa un solo gruppo. I turni senza luogo finiscono in un gruppo con place = "".
 */
export function groupByPlace(shifts: Shift[]): PlaceGroup[] {
  const groups: PlaceGroup[] = []
  for (const s of sortShifts(shifts)) {
    const place = s.place.trim()
    const g = groups.find((x) => normalize(x.place) === normalize(place))
    if (g) g.people = uniqueNames([...g.people, ...s.people])
    else groups.push({ place, people: uniqueNames(s.people) })
  }
  return groups.filter((g) => g.place || g.people.length)
}

export function buildMonth(year: number, month0: number, shifts: Shift[]): MonthSummary {
  const byDate = new Map<ISODate, Shift[]>()
  for (const s of shifts) {
    const list = byDate.get(s.date) ?? []
    list.push(s)
    byDate.set(s.date, list)
  }

  const weeks: WeekSummary[] = monthWeeks(year, month0).map((w) => {
    const days: DaySummary[] = w.days.map(({ date, inMonth }) => {
      const dayShifts = sortShifts(byDate.get(date) ?? [])
      return {
        date,
        inMonth,
        weekend: isWeekend(date),
        shifts: dayShifts,
        minutes: dayShifts.reduce((a, s) => a + shiftMinutes(s), 0),
        groups: groupByPlace(dayShifts),
      }
    })
    const monthDays = days.filter((d) => d.inMonth)
    return { start: w.start, days, monthDays, minutes: monthDays.reduce((a, d) => a + d.minutes, 0) }
  })

  return { year, month0, weeks, minutes: weeks.reduce((a, w) => a + w.minutes, 0) }
}
