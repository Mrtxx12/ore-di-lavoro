// Ripartizione ordinarie / straordinarie. Ogni minuto viene classificato UNA sola volta.
//
// Ordine di applicazione, per ogni settimana lun→dom in ordine cronologico:
//   1. Weekend: se "weekend tutto straordinario" è attivo, sabato e domenica sono
//      interamente straordinari e NON contano per la soglia settimanale.
//   2. Soglia giornaliera: la parte del giorno oltre la soglia è straordinaria.
//   3. Soglia settimanale: le ore rimaste ordinarie si sommano nella settimana;
//      quando la somma supera la soglia, l'eccedenza (sui giorni successivi) diventa
//      straordinaria. Le ore già straordinarie per 1 o 2 non vengono contate di nuovo.
//
// La soglia settimanale considera sempre la settimana intera, anche se è a cavallo
// di due mesi; il totale del mese somma poi solo i giorni del mese.

import { addDays, isWeekend, mondayOf, type ISODate } from './dates'

export interface OvertimeRules {
  daily: { enabled: boolean; hours: number }
  weekly: { enabled: boolean; hours: number }
  weekendAll: boolean
}

export const DEFAULT_RULES: OvertimeRules = {
  daily: { enabled: true, hours: 8 },
  weekly: { enabled: false, hours: 40 },
  weekendAll: false,
}

export interface Split {
  total: number
  ordinary: number
  overtime: number
}

export const ZERO: Split = { total: 0, ordinary: 0, overtime: 0 }

export function addSplit(a: Split, b: Split): Split {
  return { total: a.total + b.total, ordinary: a.ordinary + b.ordinary, overtime: a.overtime + b.overtime }
}

export function sumSplits(list: Split[]): Split {
  return list.reduce(addSplit, ZERO)
}

const hoursToMin = (h: number) => Math.max(0, Math.round((Number(h) || 0) * 60))

/**
 * Ripartisce una settimana. `days` sono le date (qualsiasi ordine, stessa settimana),
 * `minutesOf` restituisce i minuti lavorati in quella data.
 */
export function splitWeek(
  days: ISODate[],
  minutesOf: (d: ISODate) => number,
  rules: OvertimeRules,
): Map<ISODate, Split> {
  const out = new Map<ISODate, Split>()
  const dailyLimit = rules.daily.enabled ? hoursToMin(rules.daily.hours) : Infinity
  const weeklyLimit = rules.weekly.enabled ? hoursToMin(rules.weekly.hours) : Infinity
  let weekOrdinary = 0

  for (const date of [...days].sort()) {
    const total = Math.max(0, minutesOf(date))
    if (rules.weekendAll && isWeekend(date)) {
      out.set(date, { total, ordinary: 0, overtime: total })
      continue
    }
    const dailyOt = Math.max(0, total - dailyLimit)
    const candidate = total - dailyOt
    const room = Math.max(0, weeklyLimit - weekOrdinary)
    const ordinary = Math.min(candidate, room)
    weekOrdinary += ordinary
    out.set(date, { total, ordinary, overtime: total - ordinary })
  }
  return out
}

/**
 * Ripartisce un insieme di date raggruppandole per settimana (lun–dom).
 * Per un risultato corretto della soglia settimanale passare settimane complete.
 */
export function splitDays(
  dates: ISODate[],
  minutesOf: (d: ISODate) => number,
  rules: OvertimeRules,
): Map<ISODate, Split> {
  const byWeek = new Map<ISODate, ISODate[]>()
  for (const d of dates) {
    const k = mondayOf(d)
    const list = byWeek.get(k) ?? []
    list.push(d)
    byWeek.set(k, list)
  }
  const out = new Map<ISODate, Split>()
  for (const list of byWeek.values()) {
    for (const [d, s] of splitWeek(list, minutesOf, rules)) out.set(d, s)
  }
  return out
}

export function weekDates(monday: ISODate): ISODate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}
