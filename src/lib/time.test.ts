import { describe, expect, it } from 'vitest'
import { crossesMidnight, findOverlaps, grossMinutes, parseTime, shiftMinutes, stepQuarter, totalMinutes } from './time'

describe('parseTime', () => {
  it.each([
    ['7', '07:00'],
    ['07', '07:00'],
    ['730', '07:30'],
    ['0730', '07:30'],
    ['7:30', '07:30'],
    ['7.30', '07:30'],
    ['7,3', '07:30'],
    ['17 45', '17:45'],
    ['23:59', '23:59'],
    ['0', '00:00'],
    ['7:07', '07:07'],
  ])('%s → %s', (input, out) => expect(parseTime(input)).toBe(out))

  it.each(['', '24:00', '7:60', 'abc', '12345', '-1'])('rifiuta %s', (input) => expect(parseTime(input)).toBeNull())
})

describe('durata turno', () => {
  it('calcola fine − inizio − pausa', () => {
    expect(shiftMinutes({ start: '08:00', end: '17:00', breakMin: 60 })).toBe(480)
  })
  it('gestisce orari precisi', () => {
    expect(shiftMinutes({ start: '07:52', end: '12:07', breakMin: 0 })).toBe(255)
  })
  it('gestisce i turni oltre la mezzanotte', () => {
    expect(crossesMidnight('22:00', '02:00')).toBe(true)
    expect(grossMinutes('22:00', '02:00')).toBe(240)
    expect(shiftMinutes({ start: '22:00', end: '06:00', breakMin: 30 })).toBe(450)
    expect(grossMinutes('23:30', '00:00')).toBe(30)
  })
  it('inizio = fine vale zero', () => {
    expect(grossMinutes('08:00', '08:00')).toBe(0)
  })
  it('la pausa non rende mai negativo il turno', () => {
    expect(shiftMinutes({ start: '08:00', end: '08:30', breakMin: 60 })).toBe(0)
  })
  it('somma più turni', () => {
    expect(
      totalMinutes([
        { start: '08:00', end: '12:00', breakMin: 0 },
        { start: '13:00', end: '17:30', breakMin: 15 },
      ]),
    ).toBe(240 + 255)
  })
})

describe('sovrapposizioni', () => {
  it('trova turni sovrapposti', () => {
    expect(
      findOverlaps([
        { start: '08:00', end: '12:00', breakMin: 0 },
        { start: '11:30', end: '14:00', breakMin: 0 },
        { start: '14:00', end: '16:00', breakMin: 0 },
      ]),
    ).toEqual([[0, 1]])
  })
  it('considera i turni oltre la mezzanotte', () => {
    expect(
      findOverlaps([
        { start: '22:00', end: '02:00', breakMin: 0 },
        { start: '23:00', end: '23:30', breakMin: 0 },
      ]),
    ).toEqual([[0, 1]])
  })
  it('turni consecutivi non si sovrappongono', () => {
    expect(
      findOverlaps([
        { start: '08:00', end: '12:00', breakMin: 0 },
        { start: '12:00', end: '13:00', breakMin: 0 },
      ]),
    ).toEqual([])
  })
})

describe('stepQuarter', () => {
  it('va al quarto successivo/precedente', () => {
    expect(stepQuarter('07:10', 1)).toBe('07:15')
    expect(stepQuarter('07:10', -1)).toBe('07:00')
    expect(stepQuarter('07:15', 1)).toBe('07:30')
    expect(stepQuarter('07:15', -1)).toBe('07:00')
    expect(stepQuarter('23:45', 1)).toBe('00:00')
    expect(stepQuarter('00:00', -1)).toBe('23:45')
  })
})
