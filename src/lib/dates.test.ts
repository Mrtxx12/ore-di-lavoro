import { describe, expect, it } from 'vitest'
import { addDays, addMonths, isWeekend, mondayOf, monthGridRange, monthWeeks, weekdayMon0 } from './dates'
import { dayLabel, formatDecimal, formatHM, longDate, monthLabel, rangeLabel } from './format'

describe('date', () => {
  it('lunedì = 0, domenica = 6', () => {
    expect(weekdayMon0('2026-12-07')).toBe(0) // lunedì
    expect(weekdayMon0('2026-12-06')).toBe(6) // domenica
    expect(isWeekend('2026-12-05')).toBe(true)
    expect(isWeekend('2026-12-04')).toBe(false)
  })
  it('attraversa il cambio dell’ora legale senza errori', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26')
  })
  it('lunedì della settimana', () => {
    expect(mondayOf('2026-12-06')).toBe('2026-11-30')
    expect(mondayOf('2026-12-07')).toBe('2026-12-07')
  })
  it('addMonths', () => {
    expect(addMonths(2026, 11, 1)).toEqual({ year: 2027, month0: 0 })
    expect(addMonths(2026, 0, -1)).toEqual({ year: 2025, month0: 11 })
  })
})

describe('settimane del mese', () => {
  it('dicembre 2026: settimane a cavallo con novembre e gennaio', () => {
    const w = monthWeeks(2026, 11)
    expect(w).toHaveLength(5)
    expect(w[0].start).toBe('2026-11-30')
    expect(w[0].days[0]).toEqual({ date: '2026-11-30', inMonth: false })
    expect(w[0].days[1]).toEqual({ date: '2026-12-01', inMonth: true })
    expect(w[4].days.filter((d) => d.inMonth).map((d) => d.date)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
    ])
    const inMonth = w.flatMap((x) => x.days).filter((d) => d.inMonth)
    expect(inMonth).toHaveLength(31)
  })
  it('febbraio 2027 inizia di lunedì', () => {
    const w = monthWeeks(2027, 1)
    expect(w[0].start).toBe('2027-02-01')
    expect(w).toHaveLength(4)
  })
  it('griglia completa', () => {
    expect(monthGridRange(2026, 11)).toEqual({ from: '2026-11-30', to: '2027-01-03' })
  })
})

describe('formati italiani', () => {
  it('ore e minuti', () => {
    expect(formatHM(450)).toBe('7h 30m')
    expect(formatHM(480)).toBe('8h')
    expect(formatHM(45)).toBe('45m')
    expect(formatHM(0)).toBe('0h')
    expect(formatHM(605)).toBe('10h 05m')
  })
  it('decimale con virgola', () => {
    expect(formatDecimal(450)).toBe('7,50')
    expect(formatDecimal(480)).toBe('8,00')
    expect(formatDecimal(20)).toBe('0,33')
  })
  it('etichette', () => {
    expect(dayLabel('2026-12-07')).toBe('Lun 7')
    expect(longDate('2026-12-07')).toBe('Lunedì 7 dicembre 2026')
    expect(monthLabel(2026, 11)).toBe('Dicembre 2026')
    expect(rangeLabel('2026-11-30', '2026-12-06')).toBe('30 nov – 6 dic')
    expect(rangeLabel('2026-12-07', '2026-12-13')).toBe('7 – 13 dic')
  })
})
