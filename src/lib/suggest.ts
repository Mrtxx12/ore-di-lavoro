// Suggerimenti per luoghi e persone, calcolati dallo storico dei turni.

import { parseISO, type ISODate } from './dates'

export interface NameStat {
  name: string
  count: number
  lastUsed: ISODate
}

export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/** Raccoglie i nomi con numero di utilizzi e ultima data. Maiuscole/minuscole unificate. */
export function collectNames(entries: Array<{ date: ISODate; names: string[] }>, hidden: string[] = []): NameStat[] {
  const hiddenSet = new Set(hidden.map(normalize))
  const map = new Map<string, NameStat>()
  for (const { date, names } of entries) {
    for (const raw of names) {
      const name = raw.trim()
      if (!name) continue
      const key = normalize(name)
      if (hiddenSet.has(key)) continue
      const cur = map.get(key)
      if (!cur) map.set(key, { name, count: 1, lastUsed: date })
      else {
        cur.count++
        if (date > cur.lastUsed) {
          cur.lastUsed = date
          cur.name = name // vince la grafia più recente
        }
      }
    }
  }
  return [...map.values()]
}

/** Punteggio: frequenza + bonus di recenza che decade in ~1 mese. */
export function score(stat: NameStat, today: ISODate): number {
  const days = Math.max(0, (parseISO(today).getTime() - parseISO(stat.lastUsed).getTime()) / 86_400_000)
  return stat.count + 10 * Math.exp(-days / 30)
}

export function rankNames(stats: NameStat[], today: ISODate): NameStat[] {
  return [...stats].sort((a, b) => score(b, today) - score(a, today) || a.name.localeCompare(b.name, 'it'))
}

/** Filtra per testo (senza accenti/maiuscole), preferendo chi inizia con il testo. */
export function filterNames(ranked: NameStat[], query: string, exclude: string[] = [], limit = 6): string[] {
  const q = normalize(query)
  const ex = new Set(exclude.map(normalize))
  const pool = ranked.filter((s) => !ex.has(normalize(s.name)))
  if (!q) return pool.slice(0, limit).map((s) => s.name)
  const starts = pool.filter((s) => normalize(s.name).startsWith(q))
  const contains = pool.filter((s) => !normalize(s.name).startsWith(q) && normalize(s.name).includes(q))
  return [...starts, ...contains]
    .filter((s) => normalize(s.name) !== q)
    .slice(0, limit)
    .map((s) => s.name)
}

/** Sostituisce un nome in una lista (rinomina), eliminando i duplicati che ne derivano. */
export function renameInList(list: string[], from: string, to: string): string[] {
  const f = normalize(from)
  const out: string[] = []
  for (const n of list) {
    const v = normalize(n) === f ? to : n
    if (!out.some((o) => normalize(o) === normalize(v))) out.push(v)
  }
  return out
}

/** Toglie vuoti e duplicati (ignorando maiuscole/accenti), mantenendo l'ordine. */
export function uniqueNames(list: string[]): string[] {
  const out: string[] = []
  for (const raw of list) {
    const n = raw.trim()
    if (n && !out.some((o) => normalize(o) === normalize(n))) out.push(n)
  }
  return out
}
