import { useEffect, useRef, useState } from 'react'
import { saveShift } from '../db'
import { formatDuration, type DurationFormat } from '../lib/format'
import type { Shift } from '../lib/model'
import type { NameStat } from '../lib/suggest'
import { crossesMidnight, grossMinutes, shiftMinutes } from '../lib/time'
import { PeopleInput, PlaceInput } from './NameInputs'
import { TimeField } from './TimeField'

interface Props {
  shift: Shift
  index: number
  fmt: DurationFormat
  overlapping: boolean
  places: NameStat[]
  people: NameStat[]
  onDuplicate: (s: Shift) => void
  onDelete: (s: Shift) => void
}

/** Un turno modificabile. Le modifiche si salvano da sole (dopo una breve pausa). */
export function ShiftCard({ shift, index, fmt, overlapping, places, people, onDuplicate, onDelete }: Props) {
  const [s, setS] = useState(shift)
  const latest = useRef(shift)
  const editVersion = useRef(0)
  const savedVersion = useRef(0)
  const timer = useRef<number>(undefined)

  // Aggiorna dallo storage solo se non ci sono modifiche locali in sospeso.
  useEffect(() => {
    if (editVersion.current === savedVersion.current) {
      latest.current = shift
      setS(shift)
    }
  }, [shift])

  const flush = () => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    if (editVersion.current === savedVersion.current) return
    const v = editVersion.current
    void saveShift(latest.current).then(() => {
      savedVersion.current = Math.max(savedVersion.current, v)
    })
  }

  const update = (patch: Partial<Shift>) => {
    const next = { ...latest.current, ...patch }
    latest.current = next
    editVersion.current++
    setS(next)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, 400)
  }

  // Salva quando il turno sparisce (chiusura dettaglio) o l'app va in background.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      flush()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const minutes = shiftMinutes(s)
  const gross = grossMinutes(s.start, s.end)
  const overnight = crossesMidnight(s.start, s.end)
  const [showNote, setShowNote] = useState(Boolean(shift.note))

  return (
    <section className={`card shift-card ${overlapping ? 'warn' : ''}`}>
      <header className="shift-head">
        <span className="shift-title">Turno {index + 1}</span>
        <span className="shift-hours">{formatDuration(minutes, fmt)}</span>
      </header>

      <div className="time-row">
        <TimeField label="Inizio" value={s.start} onChange={(start) => update({ start })} />
        <TimeField label="Fine" value={s.end} onChange={(end) => update({ end })} />
      </div>
      {overnight && <p className="badge-line">🌙 Finisce il giorno dopo (+1). Le ore contano su questo giorno.</p>}
      {gross === 0 && <p className="warn-line">⚠️ Inizio e fine coincidono: il turno vale 0 ore.</p>}
      {gross > 0 && s.breakMin >= gross && <p className="warn-line">⚠️ La pausa è più lunga del turno.</p>}
      {overlapping && <p className="warn-line">⚠️ Si sovrappone a un altro turno di questo giorno.</p>}

      <div className="field">
        <span className="field-label">Pausa (minuti)</span>
        <div className="break-row">
          {[0, 30, 60].map((b) => (
            <button key={b} type="button" className={`chip-btn ${s.breakMin === b ? 'selected' : ''}`} onClick={() => update({ breakMin: b })}>
              {b === 0 ? 'Nessuna' : `${b}'`}
            </button>
          ))}
          <input
            className="input break-input"
            type="number"
            inputMode="numeric"
            min={0}
            step={5}
            aria-label="Pausa in minuti"
            value={s.breakMin || ''}
            placeholder="altro"
            onChange={(e) => update({ breakMin: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
          />
        </div>
      </div>

      <PlaceInput value={s.place} ranked={places} onChange={(place) => update({ place })} />
      <PeopleInput value={s.people} ranked={people} onChange={(p) => update({ people: p })} />

      {showNote ? (
        <label className="field">
          <span className="field-label">Nota</span>
          <textarea className="input textarea" rows={2} value={s.note} onChange={(e) => update({ note: e.target.value })} />
        </label>
      ) : (
        <button type="button" className="link-btn" onClick={() => setShowNote(true)}>
          + Aggiungi nota
        </button>
      )}

      <footer className="shift-actions">
        <button
          type="button"
          className="btn"
          onClick={() => {
            flush()
            onDuplicate(latest.current)
          }}
        >
          ⧉ Duplica turno
        </button>
        <button type="button" className="btn btn-danger-outline" onClick={() => onDelete(latest.current)}>
          🗑 Elimina turno
        </button>
      </footer>
    </section>
  )
}
