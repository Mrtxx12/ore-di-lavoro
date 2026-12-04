// Calcoli sugli orari dei turni. Tutto in minuti, nessuna dipendenza da Date/fuso.

export const DAY_MINUTES = 24 * 60

/** Turno ridotto ai soli campi necessari ai calcoli. */
export interface TimedShift {
  id?: string
  start: string // "HH:mm"
  end: string // "HH:mm"
  breakMin: number
}

/**
 * Interpreta un orario scritto a mano. Accetta: "7", "07", "730", "0730",
 * "7:30", "7.30", "7,30", "7 30", "24:00" NON è valido (usa "00:00").
 * Restituisce "HH:mm" oppure null se non valido.
 */
export function parseTime(input: string): string | null {
  const s = input.trim()
  if (!s) return null
  let h: number
  let m: number
  const sep = s.match(/^(\d{1,2})\s*[:.,h\s]\s*(\d{1,2})$/i)
  if (sep) {
    h = Number(sep[1])
    m = Number(sep[2])
    if (sep[2].length === 1) m = m * 10 // "7.3" → 7:30
  } else if (/^\d{1,4}$/.test(s)) {
    if (s.length <= 2) {
      h = Number(s)
      m = 0
    } else {
      h = Number(s.slice(0, s.length - 2))
      m = Number(s.slice(-2))
    }
  } else {
    return null
  }
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) return null
  return fromMinutes(h * 60 + m)
}

export function isValidTime(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
}

export function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

/** Minuti → "HH:mm" (modulo 24h). */
export function fromMinutes(min: number): string {
  const v = ((Math.round(min) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES
  const h = Math.floor(v / 60)
  const m = v % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Vero se il turno finisce il giorno dopo (fine < inizio, es. 22:00–02:00). */
export function crossesMidnight(start: string, end: string): boolean {
  return toMinutes(end) < toMinutes(start)
}

/** Durata lorda in minuti. Fine uguale a inizio → 0 (turno non valido). */
export function grossMinutes(start: string, end: string): number {
  if (!isValidTime(start) || !isValidTime(end)) return 0
  const s = toMinutes(start)
  let e = toMinutes(end)
  if (e < s) e += DAY_MINUTES
  return e - s
}

/** Minuti lavorati = fine − inizio − pausa (mai negativo). */
export function shiftMinutes(shift: TimedShift): number {
  const brk = Math.max(0, Math.round(Number(shift.breakMin) || 0))
  return Math.max(0, grossMinutes(shift.start, shift.end) - brk)
}

export function totalMinutes(shifts: TimedShift[]): number {
  return shifts.reduce((acc, s) => acc + shiftMinutes(s), 0)
}

/** Intervallo [inizio, fine) in minuti dalla mezzanotte del giorno del turno. */
export function shiftInterval(shift: TimedShift): [number, number] {
  const s = toMinutes(shift.start)
  return [s, s + grossMinutes(shift.start, shift.end)]
}

/** Coppie di indici di turni che si sovrappongono (stesso giorno). */
export function findOverlaps(shifts: TimedShift[]): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (let i = 0; i < shifts.length; i++) {
    const [a1, a2] = shiftInterval(shifts[i])
    if (a2 <= a1) continue
    for (let j = i + 1; j < shifts.length; j++) {
      const [b1, b2] = shiftInterval(shifts[j])
      if (b2 <= b1) continue
      if (a1 < b2 && b1 < a2) out.push([i, j])
    }
  }
  return out
}

/** Sposta l'orario al quarto d'ora successivo/precedente (es. 7:10 → 7:15 / 7:00). */
export function stepQuarter(t: string, dir: 1 | -1): string {
  const m = isValidTime(t) ? toMinutes(t) : 8 * 60
  const q = 15
  const next = dir === 1 ? Math.floor(m / q) * q + q : Math.ceil(m / q) * q - q
  return fromMinutes(next)
}
