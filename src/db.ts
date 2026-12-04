// Database locale (IndexedDB via Dexie). I dati non lasciano mai il dispositivo.
//
// IMPORTANTE per gli aggiornamenti: non cancellare né rinominare mai il database.
// Per cambiare lo schema aggiungere db.version(N+1).stores(...).upgrade(...) sotto la v1:
// Dexie migra i dati esistenti senza perderli.

import Dexie, { type Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { defaultSettings, newId, type Settings, type Shift } from './lib/model'
import { normalize, renameInList, uniqueNames } from './lib/suggest'
import type { ISODate } from './lib/dates'

interface MetaRow {
  key: string
  value: unknown
}

class OreDB extends Dexie {
  shifts!: Table<Shift, string>
  meta!: Table<MetaRow, string>

  constructor() {
    super('ore-di-lavoro')
    this.version(1).stores({
      shifts: 'id, date, place, *people',
      meta: 'key',
    })
  }
}

export const db = new OreDB()

// ---------- Impostazioni ----------

function mergeSettings(stored: Partial<Settings> | undefined): Settings {
  const base = defaultSettings()
  if (!stored) return base
  return {
    ...base,
    ...stored,
    rules: {
      daily: { ...base.rules.daily, ...(stored.rules?.daily ?? {}) },
      weekly: { ...base.rules.weekly, ...(stored.rules?.weekly ?? {}) },
      weekendAll: stored.rules?.weekendAll ?? base.rules.weekendAll,
    },
  }
}

export async function getSettings(): Promise<Settings> {
  const row = await db.meta.get('settings')
  return mergeSettings(row?.value as Partial<Settings> | undefined)
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const cur = await getSettings()
    await db.meta.put({ key: 'settings', value: { ...cur, ...patch } })
  })
}

/** Al primo avvio salva le impostazioni predefinite (registra la data di primo utilizzo). */
export async function ensureSettings(): Promise<void> {
  const row = await db.meta.get('settings')
  if (!row) await db.meta.put({ key: 'settings', value: defaultSettings() })
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(async () => mergeSettings((await db.meta.get('settings'))?.value as Partial<Settings>), [])
}

// ---------- Turni ----------

export function shiftsBetween(from: ISODate, to: ISODate): Promise<Shift[]> {
  return db.shifts.where('date').between(from, to, true, true).toArray()
}

export async function saveShift(shift: Shift): Promise<void> {
  const clean: Shift = {
    ...shift,
    place: shift.place.trim(),
    people: uniqueNames(shift.people),
    updatedAt: Date.now(),
  }
  await db.transaction('rw', db.shifts, db.meta, async () => {
    await db.shifts.put(clean)
    // Se si riusa un nome eliminato dai suggerimenti, torna a essere suggerito.
    const s = await getSettings()
    const hp = s.hiddenPlaces.filter((n) => normalize(n) !== normalize(clean.place))
    const hpe = s.hiddenPeople.filter((n) => !clean.people.some((p) => normalize(p) === normalize(n)))
    if (hp.length !== s.hiddenPlaces.length || hpe.length !== s.hiddenPeople.length)
      await db.meta.put({ key: 'settings', value: { ...s, hiddenPlaces: hp, hiddenPeople: hpe } })
  })
}

export function deleteShift(id: string): Promise<void> {
  return db.shifts.delete(id)
}

export function makeShift(date: ISODate, data: Partial<Shift> = {}): Shift {
  const now = Date.now()
  return {
    id: newId(),
    date,
    start: '08:00',
    end: '17:00',
    breakMin: 60,
    place: '',
    people: [],
    note: '',
    createdAt: now,
    updatedAt: now,
    ...data,
  }
}

/** Ultimo giorno precedente a `date` che ha dei turni (entro 60 giorni). */
export async function previousWorkedDay(date: ISODate): Promise<{ date: ISODate; shifts: Shift[] } | null> {
  const last = await db.shifts.where('date').below(date).last()
  if (!last) return null
  const shifts = await db.shifts.where('date').equals(last.date).toArray()
  return { date: last.date, shifts }
}

// ---------- Luoghi e persone ----------

/** Rinomina un luogo in tutto lo storico. */
export async function renamePlace(from: string, to: string): Promise<number> {
  const target = to.trim()
  return db.transaction('rw', db.shifts, db.meta, async () => {
    const all = await db.shifts.filter((s) => normalize(s.place) === normalize(from)).toArray()
    for (const s of all) await db.shifts.put({ ...s, place: target, updatedAt: Date.now() })
    const st = await getSettings()
    await db.meta.put({
      key: 'settings',
      value: { ...st, hiddenPlaces: st.hiddenPlaces.filter((n) => normalize(n) !== normalize(target)) },
    })
    return all.length
  })
}

/** Rinomina una persona in tutto lo storico (unisce i duplicati). */
export async function renamePerson(from: string, to: string): Promise<number> {
  const target = to.trim()
  return db.transaction('rw', db.shifts, db.meta, async () => {
    const all = await db.shifts.filter((s) => s.people.some((p) => normalize(p) === normalize(from))).toArray()
    for (const s of all) await db.shifts.put({ ...s, people: renameInList(s.people, from, target), updatedAt: Date.now() })
    const st = await getSettings()
    await db.meta.put({
      key: 'settings',
      value: { ...st, hiddenPeople: st.hiddenPeople.filter((n) => normalize(n) !== normalize(target)) },
    })
    return all.length
  })
}

/** Toglie un nome dai suggerimenti. I turni passati restano invariati. */
export async function hideName(kind: 'place' | 'person', name: string): Promise<void> {
  const st = await getSettings()
  if (kind === 'place') await saveSettings({ hiddenPlaces: [...st.hiddenPlaces, name] })
  else await saveSettings({ hiddenPeople: [...st.hiddenPeople, name] })
}

/** Dati grezzi per i suggerimenti (luogo e persone per data). */
export function useNameEntries() {
  return useLiveQuery(async () => {
    const all = await db.shifts.toArray()
    return {
      places: all.map((s) => ({ date: s.date, names: [s.place] })),
      people: all.map((s) => ({ date: s.date, names: s.people })),
    }
  }, [])
}

// ---------- Backup ----------

export async function allShifts(): Promise<Shift[]> {
  return db.shifts.orderBy('date').toArray()
}

/** Sostituisce TUTTI i dati con quelli del backup, in un'unica transazione. */
export async function replaceAll(settings: Settings, shifts: Shift[]): Promise<void> {
  await db.transaction('rw', db.shifts, db.meta, async () => {
    await db.shifts.clear()
    await db.shifts.bulkPut(shifts)
    const cur = await getSettings()
    // Manteniamo la data dell'ultimo backup locale: abbiamo appena importato dati salvati.
    await db.meta.put({ key: 'settings', value: { ...settings, lastBackupAt: Date.now(), firstUseAt: cur.firstUseAt } })
  })
}

export async function shiftCount(): Promise<number> {
  return db.shifts.count()
}
