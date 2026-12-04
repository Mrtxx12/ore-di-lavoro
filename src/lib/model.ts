import type { ISODate } from './dates'
import type { DurationFormat } from './format'
import { DEFAULT_RULES, type OvertimeRules } from './overtime'

export interface Shift {
  id: string
  /** Giorno in cui il turno INIZIA. Un turno 22:00–02:00 conta tutto su questo giorno. */
  date: ISODate
  start: string
  end: string
  breakMin: number
  place: string
  people: string[]
  note: string
  createdAt: number
  updatedAt: number
}

export interface Settings {
  name: string
  durationFormat: DurationFormat
  rules: OvertimeRules
  lastBackupAt: number | null
  firstUseAt: number
  backupSnoozeUntil: number | null
  /** Nomi rimossi dai suggerimenti (lo storico dei turni non viene toccato). */
  hiddenPlaces: string[]
  hiddenPeople: string[]
}

export function defaultSettings(now = Date.now()): Settings {
  return {
    name: '',
    durationFormat: 'hm',
    rules: structuredClone(DEFAULT_RULES),
    lastBackupAt: null,
    firstUseAt: now,
    backupSnoozeUntil: null,
    hiddenPlaces: [],
    hiddenPeople: [],
  }
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    try {
      return crypto.randomUUID()
    } catch {
      /* contesto non sicuro (http su LAN): fallback */
    }
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
