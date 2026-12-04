// Formato e validazione del file di backup (puro, testabile).

import { isValidTime } from './time'
import { defaultSettings, type Settings, type Shift } from './model'

export const BACKUP_APP = 'ore-di-lavoro'
export const BACKUP_VERSION = 1

export interface BackupFile {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
  settings: Settings
  shifts: Shift[]
}

export function makeBackup(settings: Settings, shifts: Shift[], now = new Date()): BackupFile {
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), settings, shifts }
}

export class BackupError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** Valida e normalizza un backup letto da file. Lancia BackupError con messaggio in italiano. */
export function parseBackup(text: string): BackupFile {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupError('Il file non è un backup valido (JSON non leggibile).')
  }
  if (!isObj(data) || data.app !== BACKUP_APP) throw new BackupError('Questo file non è un backup di Ore di Lavoro.')
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION)
    throw new BackupError('Backup creato da una versione più recente dell’app: aggiorna prima l’app.')
  if (!Array.isArray(data.shifts)) throw new BackupError('Backup incompleto: mancano i turni.')

  const shifts: Shift[] = data.shifts.map((raw, i) => {
    if (!isObj(raw)) throw new BackupError(`Turno n. ${i + 1} non valido.`)
    const date = String(raw.date ?? '')
    const start = String(raw.start ?? '')
    const end = String(raw.end ?? '')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isValidTime(start) || !isValidTime(end))
      throw new BackupError(`Turno n. ${i + 1} con data o orari non validi.`)
    return {
      id: String(raw.id ?? `${date}-${i}`),
      date,
      start,
      end,
      breakMin: Math.max(0, Number(raw.breakMin) || 0),
      place: String(raw.place ?? ''),
      people: Array.isArray(raw.people) ? raw.people.map(String) : [],
      note: String(raw.note ?? ''),
      createdAt: Number(raw.createdAt) || Date.now(),
      updatedAt: Number(raw.updatedAt) || Date.now(),
    }
  })

  const base = defaultSettings()
  const s = isObj(data.settings) ? (data.settings as Partial<Settings>) : {}
  const settings: Settings = {
    ...base,
    ...s,
    rules: {
      daily: { ...base.rules.daily, ...(s.rules?.daily ?? {}) },
      weekly: { ...base.rules.weekly, ...(s.rules?.weekly ?? {}) },
      weekendAll: Boolean(s.rules?.weekendAll ?? base.rules.weekendAll),
    },
    hiddenPlaces: Array.isArray(s.hiddenPlaces) ? s.hiddenPlaces.map(String) : [],
    hiddenPeople: Array.isArray(s.hiddenPeople) ? s.hiddenPeople.map(String) : [],
  }

  return { app: BACKUP_APP, version: data.version, exportedAt: String(data.exportedAt ?? ''), settings, shifts }
}
