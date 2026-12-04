import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db, deleteShift, makeShift, previousWorkedDay, saveShift } from '../db'
import { useBackLayer } from '../hooks/useBackLayer'
import { addDays, isWeekend, mondayOf, type ISODate } from '../lib/dates'
import { formatDuration, longDate } from '../lib/format'
import { sortShifts } from '../lib/month'
import { newId, type Settings, type Shift } from '../lib/model'
import { splitWeek, weekDates, ZERO } from '../lib/overtime'
import type { NameStat } from '../lib/suggest'
import { findOverlaps, fromMinutes, grossMinutes, shiftMinutes, toMinutes } from '../lib/time'
import { useDialogs } from './Dialogs'
import { ShiftCard } from './ShiftCard'

interface Props {
  date: ISODate
  settings: Settings
  places: NameStat[]
  people: NameStat[]
  onChangeDate: (d: ISODate) => void
  onClose: () => void
}

export function DayDetail({ date, settings, places, people, onChangeDate, onClose }: Props) {
  useBackLayer(true, onClose)
  const { confirm, toast } = useDialogs()
  const fmt = settings.durationFormat
  const monday = mondayOf(date)

  const weekShifts = useLiveQuery(
    () => db.shifts.where('date').between(monday, addDays(monday, 6), true, true).toArray(),
    [monday],
  )
  const shifts = useMemo(() => sortShifts((weekShifts ?? []).filter((s) => s.date === date)), [weekShifts, date])

  const split = useMemo(() => {
    if (!weekShifts) return ZERO
    const minutes = (d: ISODate) => weekShifts.filter((s) => s.date === d).reduce((a, s) => a + shiftMinutes(s), 0)
    return splitWeek(weekDates(monday), minutes, settings.rules).get(date) ?? ZERO
  }, [weekShifts, monday, date, settings.rules])

  const overlapIdx = useMemo(() => new Set(findOverlaps(shifts).flat()), [shifts])

  const addShift = async () => {
    const last = shifts.reduce<Shift | null>(
      (acc, s) => (!acc || toMinutes(s.start) + grossMinutes(s.start, s.end) > toMinutes(acc.start) + grossMinutes(acc.start, acc.end) ? s : acc),
      null,
    )
    const shift = last
      ? makeShift(date, { start: last.end, end: fromMinutes(toMinutes(last.end) + 240), breakMin: 0, place: last.place, people: [...last.people] })
      : makeShift(date)
    await saveShift(shift)
    requestAnimationFrame(() => document.getElementById(`shift-${shift.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const duplicate = async (s: Shift) => {
    const dur = grossMinutes(s.start, s.end)
    const now = Date.now()
    const copy: Shift = { ...s, id: newId(), start: s.end, end: fromMinutes(toMinutes(s.end) + dur), createdAt: now, updatedAt: now, people: [...s.people] }
    await saveShift(copy)
    toast(`Turno duplicato: ${copy.start}–${copy.end}`)
    requestAnimationFrame(() => document.getElementById(`shift-${copy.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const remove = async (s: Shift) => {
    const ok = await confirm({
      title: 'Eliminare il turno?',
      message: `${s.start}–${s.end}${s.place ? ` · ${s.place}` : ''}`,
      confirmLabel: 'Elimina',
      danger: true,
    })
    if (ok) {
      await deleteShift(s.id)
      toast('Turno eliminato')
    }
  }

  const copyPrevious = async () => {
    const prev = await previousWorkedDay(date)
    if (!prev) {
      toast('Nessun giorno precedente con turni')
      return
    }
    const n = prev.shifts.length
    const label = longDate(prev.date)
    if (shifts.length) {
      const ok = await confirm({
        title: 'Copiare il giorno precedente?',
        message: `Aggiungo ${n === 1 ? 'il turno' : `i ${n} turni`} di ${label} a quelli già presenti.`,
        confirmLabel: 'Copia',
      })
      if (!ok) return
    }
    const now = Date.now()
    for (const [i, s] of sortShifts(prev.shifts).entries()) {
      await saveShift({ ...s, id: newId(), date, people: [...s.people], createdAt: now + i, updatedAt: now + i })
    }
    toast(`Copiat${n === 1 ? 'o 1 turno' : `i ${n} turni`} da ${label}`)
  }

  return (
    <div className="layer" role="dialog" aria-modal="true" aria-label={longDate(date)}>
      <header className="topbar">
        <button className="icon-btn" aria-label="Chiudi" onClick={onClose}>
          ←
        </button>
        <div className="topbar-title">
          <div className={`day-title ${isWeekend(date) ? 'weekend' : ''}`}>{longDate(date)}</div>
        </div>
        <button className="icon-btn" aria-label="Giorno precedente" onClick={() => onChangeDate(addDays(date, -1))}>
          ‹
        </button>
        <button className="icon-btn" aria-label="Giorno successivo" onClick={() => onChangeDate(addDays(date, 1))}>
          ›
        </button>
      </header>

      <div className="layer-body">
        <div className="card day-total">
          <div className="big-number">{formatDuration(split.total, fmt)}</div>
          <div className="split-line">
            <span>Ordinarie {formatDuration(split.ordinary, fmt)}</span>
            <span className={split.overtime ? 'ot' : ''}>Straordinarie {formatDuration(split.overtime, fmt)}</span>
          </div>
        </div>

        {overlapIdx.size > 0 && <div className="banner banner-warn">⚠️ Alcuni turni di questo giorno si sovrappongono. Controlla gli orari.</div>}

        {weekShifts && shifts.length === 0 && (
          <div className="empty">
            <p>Nessun turno in questo giorno.</p>
          </div>
        )}

        {shifts.map((s, i) => (
          <div id={`shift-${s.id}`} key={s.id}>
            <ShiftCard
              shift={s}
              index={i}
              fmt={fmt}
              overlapping={overlapIdx.has(i)}
              places={places}
              people={people}
              onDuplicate={duplicate}
              onDelete={remove}
            />
          </div>
        ))}
        <div className="bottom-spacer" />
      </div>

      <footer className="bottombar">
        <button className="btn btn-big" onClick={copyPrevious}>
          ⤵ Copia giorno precedente
        </button>
        <button className="btn btn-big btn-primary" onClick={addShift}>
          ＋ Aggiungi turno
        </button>
      </footer>
    </div>
  )
}
