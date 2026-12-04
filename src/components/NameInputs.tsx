// Campo luogo con suggerimenti e campo persone a "chip".

import { useMemo, useState } from 'react'
import { filterNames, normalize, type NameStat } from '../lib/suggest'

interface Suggestions {
  ranked: NameStat[]
}

function SuggestionList({ items, onPick }: { items: string[]; onPick: (v: string) => void }) {
  if (!items.length) return null
  return (
    <ul className="suggestions" role="listbox">
      {items.map((s) => (
        <li key={s}>
          <button
            type="button"
            role="option"
            // pointerdown + preventDefault: il campo non perde il focus prima della scelta
            onPointerDown={(e) => {
              e.preventDefault()
              onPick(s)
            }}
            onClick={(e) => e.preventDefault()}
          >
            {s}
          </button>
        </li>
      ))}
    </ul>
  )
}

export function PlaceInput({ value, onChange, ranked }: Suggestions & { value: string; onChange: (v: string) => void }) {
  const [focus, setFocus] = useState(false)
  const items = useMemo(
    () => (focus ? filterNames(ranked, value).filter((n) => normalize(n) !== normalize(value)) : []),
    [focus, ranked, value],
  )
  return (
    <label className="field">
      <span className="field-label">Luogo / cantiere</span>
      <div className="suggest-wrap">
        <input
          className="input"
          value={value}
          placeholder="Es. Cantiere via Roma"
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        {value && (
          <button type="button" className="clear-btn" aria-label="Cancella luogo" onClick={() => onChange('')}>
            ✕
          </button>
        )}
        <SuggestionList
          items={items}
          onPick={(v) => {
            onChange(v)
            ;(document.activeElement as HTMLElement | null)?.blur()
          }}
        />
      </div>
    </label>
  )
}

export function PeopleInput({ value, onChange, ranked }: Suggestions & { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('')
  const [focus, setFocus] = useState(false)
  const items = useMemo(() => (focus ? filterNames(ranked, text, value) : []), [focus, ranked, text, value])

  const add = (name: string) => {
    const n = name.replace(/,/g, ' ').trim()
    if (n && !value.some((v) => normalize(v) === normalize(n))) onChange([...value, n])
    setText('')
  }

  return (
    <div className="field">
      <span className="field-label">Con chi</span>
      <div className="chips-box suggest-wrap">
        {value.map((p) => (
          <span key={p} className="chip">
            {p}
            <button type="button" aria-label={`Rimuovi ${p}`} onClick={() => onChange(value.filter((x) => x !== p))}>
              ✕
            </button>
          </span>
        ))}
        <input
          className="chip-input"
          value={text}
          placeholder={value.length ? 'Aggiungi…' : 'Nome e Invio'}
          autoComplete="off"
          enterKeyHint="enter"
          onChange={(e) => {
            const v = e.target.value
            if (v.endsWith(',')) add(v.slice(0, -1))
            else setText(v)
          }}
          onFocus={() => setFocus(true)}
          onBlur={() => {
            setFocus(false)
            if (text.trim()) add(text)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add(text)
            } else if (e.key === 'Backspace' && !text && value.length) {
              onChange(value.slice(0, -1))
            }
          }}
        />
        <SuggestionList items={items} onPick={add} />
      </div>
    </div>
  )
}
