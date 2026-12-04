import { describe, expect, it } from 'vitest'
import { buildMonth, groupByPlace } from './month'
import type { Shift } from './model'

const H = 60
let n = 0
const shift = (date: string, start: string, end: string, breakMin = 0, extra: Partial<Shift> = {}): Shift => ({
  id: String(++n),
  date,
  start,
  end,
  breakMin,
  place: '',
  people: [],
  note: '',
  createdAt: n,
  updatedAt: n,
  ...extra,
})

describe('buildMonth', () => {
  it('settimana a cavallo: il mese conta solo i suoi giorni', () => {
    // Lun 30/11 (novembre) e mar 1/12 (dicembre) nella stessa settimana.
    const m = buildMonth(2026, 11, [shift('2026-11-30', '07:00', '17:00'), shift('2026-12-01', '07:00', '17:00', 60)])
    const w = m.weeks[0]
    expect(w.monthDays).toHaveLength(6) // 1–6 dicembre
    expect(w.days[0].minutes).toBe(10 * H) // il 30/11 è nella griglia…
    expect(w.minutes).toBe(9 * H) // …ma non nel totale di dicembre
    expect(m.minutes).toBe(9 * H)
  })

  it('tutte le ore sono ore normali (nessuna soglia)', () => {
    const m = buildMonth(2026, 11, [shift('2026-12-05', '06:00', '20:00')]) // sabato, 14h
    expect(m.minutes).toBe(14 * H)
  })

  it('turno oltre mezzanotte conta sul giorno di inizio', () => {
    const m = buildMonth(2026, 11, [shift('2026-12-07', '22:00', '02:00')])
    expect(m.weeks[1].days[0].minutes).toBe(240)
    expect(m.weeks[1].days[1].minutes).toBe(0)
  })

  it('ordina i turni e somma il giorno', () => {
    const m = buildMonth(2026, 11, [shift('2026-12-09', '14:00', '18:00'), shift('2026-12-09', '08:00', '12:00')])
    const day = m.weeks[1].days[2]
    expect(day.shifts.map((s) => s.start)).toEqual(['08:00', '14:00'])
    expect(day.minutes).toBe(8 * H)
  })
})

describe('groupByPlace', () => {
  it('associa le persone al proprio luogo', () => {
    const g = groupByPlace([
      shift('2026-12-03', '13:00', '17:00', 0, { place: 'Luogo 2', people: ['Francesco', 'Matteo'] }),
      shift('2026-12-03', '08:00', '12:00', 0, { place: 'Luogo 1', people: ['Daniele', 'Greg', 'Lore'] }),
    ])
    expect(g).toEqual([
      { place: 'Luogo 1', people: ['Daniele', 'Greg', 'Lore'] },
      { place: 'Luogo 2', people: ['Francesco', 'Matteo'] },
    ])
  })

  it('stesso luogo in più turni → un solo gruppo senza doppioni', () => {
    const g = groupByPlace([
      shift('2026-12-03', '08:00', '12:00', 0, { place: 'Bello', people: ['Daniele', 'Greg'] }),
      shift('2026-12-03', '13:00', '17:00', 0, { place: 'bello', people: ['greg', 'Lore'] }),
    ])
    expect(g).toEqual([{ place: 'Bello', people: ['Daniele', 'Greg', 'Lore'] }])
  })

  it('turni senza luogo e senza persone', () => {
    const g = groupByPlace([
      shift('2026-12-03', '08:00', '12:00', 0, { people: ['Luca'] }),
      shift('2026-12-03', '13:00', '17:00'),
    ])
    expect(g).toEqual([{ place: '', people: ['Luca'] }])
  })
})
