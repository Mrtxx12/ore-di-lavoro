// Campo orario: si scrive a mano (orari precisi, es. "7:52" o "752"),
// oppure si usano −/+ (quarti d'ora) o la griglia rapida.

import { useEffect, useState } from 'react'
import { useBackLayer } from '../hooks/useBackLayer'
import { isValidTime, parseTime, stepQuarter } from '../lib/time'

interface Props {
  label: string
  value: string
  onChange: (v: string) => void
}

export function TimeField({ label, value, onChange }: Props) {
  const [text, setText] = useState(value)
  const [invalid, setInvalid] = useState(false)
  const [picker, setPicker] = useState(false)

  useEffect(() => setText(value), [value])

  const commit = () => {
    const t = parseTime(text)
    if (t) {
      setInvalid(false)
      setText(t)
      if (t !== value) onChange(t)
    } else {
      setInvalid(true)
      setText(value)
      window.setTimeout(() => setInvalid(false), 1500)
    }
  }

  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className={`time-field ${invalid ? 'invalid' : ''}`}>
        <button type="button" className="btn-step" aria-label={`${label}: 15 minuti prima`} onClick={() => onChange(stepQuarter(value, -1))}>
          −
        </button>
        <input
          className="time-input"
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          value={text}
          aria-label={label}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          }}
        />
        <button type="button" className="btn-step" aria-label={`${label}: 15 minuti dopo`} onClick={() => onChange(stepQuarter(value, 1))}>
          +
        </button>
        <button type="button" className="btn-step btn-clock" aria-label={`Scegli ${label}`} onClick={() => setPicker(true)}>
          🕒
        </button>
      </div>
      {picker && (
        <QuarterPicker
          title={label}
          value={value}
          onPick={(v) => {
            onChange(v)
            setPicker(false)
          }}
          onClose={() => setPicker(false)}
        />
      )}
    </div>
  )
}

function QuarterPicker({ title, value, onPick, onClose }: { title: string; value: string; onPick: (v: string) => void; onClose: () => void }) {
  useBackLayer(true, onClose)
  const cur = isValidTime(value) ? value : '08:00'
  const [hour, setHour] = useState(cur.slice(0, 2))
  const curMin = cur.slice(3)
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal picker" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h2>
          {title}: <span className="accent">{hour}:{hour === cur.slice(0, 2) ? curMin : '··'}</span>
        </h2>
        <div className="hour-grid">
          {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map((h) => (
            <button key={h} type="button" className={`chip-btn ${h === hour ? 'selected' : ''}`} onClick={() => setHour(h)}>
              {h}
            </button>
          ))}
        </div>
        <div className="minute-row">
          {['00', '15', '30', '45'].map((m) => (
            <button
              key={m}
              type="button"
              className={`btn btn-big ${hour === cur.slice(0, 2) && m === curMin ? 'btn-primary' : ''}`}
              onClick={() => onPick(`${hour}:${m}`)}
            >
              {hour}:{m}
            </button>
          ))}
        </div>
        <p className="hint">Per un orario preciso (es. 7:52) scrivilo direttamente nel campo.</p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>
            Annulla
          </button>
        </div>
      </div>
    </div>
  )
}
