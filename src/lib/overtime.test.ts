import { describe, expect, it } from 'vitest'
import { splitWeek, weekDates, type OvertimeRules } from './overtime'
import { buildMonth } from './month'
import type { Shift } from './model'

const H = 60
const rules = (r: Partial<OvertimeRules> = {}): OvertimeRules => ({
  daily: { enabled: false, hours: 8 },
  weekly: { enabled: false, hours: 40 },
  weekendAll: false,
  ...r,
})
// Settimana lun 7 – dom 13 dicembre 2026
const week = weekDates('2026-12-07')
const of = (hours: number[]) => (d: string) => (hours[week.indexOf(d)] ?? 0) * H

describe('splitWeek', () => {
  it('nessuna regola: tutto ordinario', () => {
    const r = splitWeek(week, of([10, 10, 10, 10, 10, 5, 0]), rules())
    expect(r.get('2026-12-07')).toEqual({ total: 600, ordinary: 600, overtime: 0 })
  })

  it('soglia giornaliera', () => {
    const r = splitWeek(week, of([9.5, 8, 7]), rules({ daily: { enabled: true, hours: 8 } }))
    expect(r.get('2026-12-07')).toEqual({ total: 570, ordinary: 480, overtime: 90 })
    expect(r.get('2026-12-08')).toEqual({ total: 480, ordinary: 480, overtime: 0 })
    expect(r.get('2026-12-09')?.overtime).toBe(0)
  })

  it('soglia settimanale: l’eccedenza va sugli ultimi giorni', () => {
    const r = splitWeek(week, of([9, 9, 9, 9, 9]), rules({ weekly: { enabled: true, hours: 40 } }))
    expect(r.get('2026-12-10')).toEqual({ total: 540, ordinary: 540, overtime: 0 }) // 36h
    expect(r.get('2026-12-11')).toEqual({ total: 540, ordinary: 240, overtime: 300 }) // 40h raggiunte
  })

  it('giornaliera + settimanale senza contare due volte', () => {
    // 5 × 10h: 2h/giorno straordinarie per la soglia giornaliera → 8h ordinarie/giorno = 40h.
    // La soglia settimanale (40h) non aggiunge altro: totale straord. = 10h, non 20h.
    const r = splitWeek(
      week,
      of([10, 10, 10, 10, 10]),
      rules({ daily: { enabled: true, hours: 8 }, weekly: { enabled: true, hours: 40 } }),
    )
    const ot = [...r.values()].reduce((a, s) => a + s.overtime, 0)
    expect(ot).toBe(10 * H)
  })

  it('giornaliera + settimanale con sabato', () => {
    // lun–ven 8h (40h ordinarie), sabato 4h → sabato tutto straordinario per soglia settimanale
    const r = splitWeek(
      week,
      of([8, 8, 8, 8, 8, 4]),
      rules({ daily: { enabled: true, hours: 8 }, weekly: { enabled: true, hours: 40 } }),
    )
    expect(r.get('2026-12-12')).toEqual({ total: 240, ordinary: 0, overtime: 240 })
  })

  it('weekend tutto straordinario e non conta per la soglia settimanale', () => {
    const r = splitWeek(
      week,
      of([0, 0, 0, 0, 0, 10, 3]),
      rules({ daily: { enabled: true, hours: 8 }, weekly: { enabled: true, hours: 40 }, weekendAll: true }),
    )
    expect(r.get('2026-12-12')).toEqual({ total: 600, ordinary: 0, overtime: 600 })
    expect(r.get('2026-12-13')).toEqual({ total: 180, ordinary: 0, overtime: 180 })
  })

  it('ordine delle date non influisce', () => {
    const a = splitWeek(week, of([9, 9, 9, 9, 9]), rules({ weekly: { enabled: true, hours: 40 } }))
    const b = splitWeek([...week].reverse(), of([9, 9, 9, 9, 9]), rules({ weekly: { enabled: true, hours: 40 } }))
    expect([...b.entries()].sort()).toEqual([...a.entries()].sort())
  })
})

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
  it('settimana a cavallo: il mese conta solo i suoi giorni, la soglia settimanale usa tutta la settimana', () => {
    // Settimana 30 nov – 6 dic 2026. Lun 30/11 (novembre) 10h, poi mar–ven 1–4 dic 10h ciascuno.
    const shifts = [
      shift('2026-11-30', '07:00', '17:00'),
      shift('2026-12-01', '07:00', '17:00'),
      shift('2026-12-02', '07:00', '17:00'),
      shift('2026-12-03', '07:00', '17:00'),
      shift('2026-12-04', '07:00', '17:00'),
    ]
    const m = buildMonth(2026, 11, shifts, rules({ weekly: { enabled: true, hours: 40 } }))
    const w = m.weeks[0]
    expect(w.monthDays).toHaveLength(6) // 1–6 dicembre
    // Settimana intera: 50h → 10h straordinarie, tutte sull'ultimo giorno (ven 4/12).
    expect(w.total).toEqual({ total: 40 * H, ordinary: 30 * H, overtime: 10 * H })
    expect(m.total).toEqual(w.total)
  })

  it('turno oltre mezzanotte conta sul giorno di inizio', () => {
    const m = buildMonth(2026, 11, [shift('2026-12-07', '22:00', '02:00')], rules())
    const day = m.weeks[1].days[0]
    expect(day.date).toBe('2026-12-07')
    expect(day.split.total).toBe(240)
    expect(m.weeks[1].days[1].split.total).toBe(0)
  })

  it('ordina i turni e raccoglie luoghi e persone unici', () => {
    const m = buildMonth(
      2026,
      11,
      [
        shift('2026-12-09', '14:00', '18:00', 0, { place: 'Cantiere B', people: ['Luca'] }),
        shift('2026-12-09', '08:00', '12:00', 0, { place: 'Cantiere A', people: ['Luca', 'Marco'] }),
      ],
      rules(),
    )
    const day = m.weeks[1].days[2]
    expect(day.shifts.map((s) => s.start)).toEqual(['08:00', '14:00'])
    expect(day.places).toEqual(['Cantiere A', 'Cantiere B'])
    expect(day.people).toEqual(['Luca', 'Marco'])
    expect(day.split.total).toBe(8 * H)
  })
})
