import { describe, expect, it } from 'vitest'
import { collectNames, filterNames, rankNames, renameInList } from './suggest'
import { BackupError, makeBackup, parseBackup } from './backupFormat'
import { defaultSettings } from './model'

describe('suggerimenti', () => {
  const entries = [
    { date: '2026-10-01', names: ['Cantiere Rossi'] },
    { date: '2026-10-02', names: ['Cantiere Rossi'] },
    { date: '2026-10-03', names: ['cantiere rossi'] },
    { date: '2026-12-03', names: ['Officina'] },
    { date: '2026-12-01', names: ['Città Alta'] },
  ]

  it('unisce maiuscole/minuscole e conta gli usi', () => {
    const s = collectNames(entries)
    const rossi = s.find((x) => x.name.toLowerCase() === 'cantiere rossi')!
    expect(rossi.count).toBe(3)
    expect(rossi.lastUsed).toBe('2026-10-03')
  })

  it('esclude i nomi nascosti', () => {
    expect(collectNames(entries, ['officina']).map((s) => s.name)).not.toContain('Officina')
  })

  it('ordina per frequenza e recenza', () => {
    const r = rankNames(collectNames(entries), '2026-12-04')
    // Officina: 1 uso ieri (1 + ~9.7). Rossi: 3 usi due mesi fa (3 + ~1.3).
    expect(r[0].name).toBe('Officina')
  })

  it('filtra senza accenti, chi inizia per primo', () => {
    const r = rankNames(collectNames(entries), '2026-12-04')
    expect(filterNames(r, 'citta')).toEqual(['Città Alta'])
    expect(filterNames(r, 'ross')).toEqual(['cantiere rossi'])
    expect(filterNames(r, '', ['Officina'])).not.toContain('Officina')
  })

  it('rinomina nella lista senza duplicati', () => {
    expect(renameInList(['Luca', 'Marco'], 'luca', 'Marco')).toEqual(['Marco'])
    expect(renameInList(['Luca', 'Marco'], 'Luca', 'Luca B.')).toEqual(['Luca B.', 'Marco'])
  })
})

describe('backup', () => {
  it('andata e ritorno', () => {
    const settings = { ...defaultSettings(1), name: 'Mario' }
    const shift = {
      id: 'a',
      date: '2026-12-01',
      start: '08:00',
      end: '17:00',
      breakMin: 60,
      place: 'X',
      people: ['Y'],
      note: '',
      createdAt: 1,
      updatedAt: 2,
    }
    const back = parseBackup(JSON.stringify(makeBackup(settings, [shift])))
    expect(back.shifts).toEqual([shift])
    expect(back.settings.name).toBe('Mario')
  })
  it('rifiuta file non validi', () => {
    expect(() => parseBackup('ciao')).toThrow(BackupError)
    expect(() => parseBackup('{"app":"altro"}')).toThrow(BackupError)
    expect(() => parseBackup('{"app":"ore-di-lavoro","version":1,"shifts":[{"date":"x"}]}')).toThrow(BackupError)
  })
})
