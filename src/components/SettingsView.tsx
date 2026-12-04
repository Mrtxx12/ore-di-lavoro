import { useEffect, useRef, useState } from 'react'
import { exportBackup, importBackup, readBackupFile } from '../backup'
import { hideName, renamePerson, renamePlace, saveSettings, shiftCount } from '../db'
import { useBackLayer } from '../hooks/useBackLayer'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { BackupError } from '../lib/backupFormat'
import { dateTimeLabel, shortDate } from '../lib/format'
import type { Settings } from '../lib/model'
import type { OvertimeRules } from '../lib/overtime'
import type { NameStat } from '../lib/suggest'
import { useDialogs } from './Dialogs'

interface Props {
  settings: Settings
  places: NameStat[]
  people: NameStat[]
  persisted: boolean | null
  onClose: () => void
}

export function SettingsView({ settings, places, people, persisted, onClose }: Props) {
  useBackLayer(true, onClose)
  const { confirm, prompt, toast } = useDialogs()
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(settings.name)
  const install = useInstallPrompt()
  const rules = settings.rules

  useEffect(() => setName(settings.name), [settings.name])

  const setRules = (patch: Partial<OvertimeRules>) => saveSettings({ rules: { ...rules, ...patch } })

  const doExport = async () => {
    const r = await exportBackup()
    if (r === 'shared') toast('Backup condiviso')
    else if (r === 'downloaded') toast('Backup scaricato nella cartella Download')
  }

  const onFile = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = ''
    if (!file) return
    try {
      const backup = await readBackupFile(file)
      const current = await shiftCount()
      const ok = await confirm({
        title: 'Importare il backup?',
        message: (
          <>
            <p>
              Il file contiene <b>{backup.shifts.length} turni</b>
              {backup.exportedAt && <> (creato il {dateTimeLabel(Date.parse(backup.exportedAt))})</>}.
            </p>
            <p className="danger-text">
              Tutti i dati attuali ({current} turni e impostazioni) verranno SOSTITUITI. L’operazione non si può annullare.
            </p>
          </>
        ),
        confirmLabel: 'Sostituisci i dati',
        danger: true,
      })
      if (!ok) return
      await importBackup(backup)
      toast(`Backup importato: ${backup.shifts.length} turni`)
    } catch (e) {
      toast(e instanceof BackupError ? e.message : 'Impossibile leggere il file.')
    }
  }

  const rename = async (kind: 'place' | 'person', old: string) => {
    const to = await prompt({ title: kind === 'place' ? 'Rinomina luogo' : 'Rinomina persona', initial: old, confirmLabel: 'Rinomina' })
    if (!to || to === old) return
    const n = kind === 'place' ? await renamePlace(old, to) : await renamePerson(old, to)
    toast(`Aggiornati ${n} turni`)
  }

  const remove = async (kind: 'place' | 'person', n: string) => {
    const ok = await confirm({
      title: `Eliminare “${n}”?`,
      message: 'Non verrà più suggerito. I turni già registrati restano invariati.',
      confirmLabel: 'Elimina',
      danger: true,
    })
    if (ok) {
      await hideName(kind, n)
      toast('Eliminato dai suggerimenti')
    }
  }

  return (
    <div className="layer" role="dialog" aria-modal="true" aria-label="Impostazioni">
      <header className="topbar">
        <button className="icon-btn" aria-label="Chiudi" onClick={onClose}>
          ←
        </button>
        <div className="topbar-title">
          <div className="month-title">Impostazioni</div>
        </div>
      </header>

      <div className="layer-body settings">
        <section className="card">
          <h3>Il tuo nome</h3>
          <input
            className="input"
            value={name}
            placeholder="Compare nell’intestazione del PDF"
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name !== settings.name && saveSettings({ name: name.trim() })}
          />
        </section>

        <section className="card">
          <h3>Formato ore</h3>
          <div className="segmented">
            <button className={settings.durationFormat === 'hm' ? 'selected' : ''} onClick={() => saveSettings({ durationFormat: 'hm' })}>
              7h 30m
            </button>
            <button className={settings.durationFormat === 'decimal' ? 'selected' : ''} onClick={() => saveSettings({ durationFormat: 'decimal' })}>
              7,50
            </button>
          </div>
        </section>

        <section className="card">
          <h3>Straordinari</h3>
          <RuleRow
            label="Oltre una soglia giornaliera"
            unit="ore al giorno"
            enabled={rules.daily.enabled}
            hours={rules.daily.hours}
            onChange={(daily) => setRules({ daily })}
          />
          <RuleRow
            label="Oltre una soglia settimanale"
            unit="ore a settimana"
            enabled={rules.weekly.enabled}
            hours={rules.weekly.hours}
            onChange={(weekly) => setRules({ weekly })}
          />
          <label className="toggle-row">
            <span>Sabato e domenica tutto straordinario</span>
            <input type="checkbox" className="switch" checked={rules.weekendAll} onChange={(e) => setRules({ weekendAll: e.target.checked })} />
          </label>
          <p className="hint">
            Ogni ora conta una volta sola: prima il weekend, poi la soglia giornaliera, infine quella settimanale sulle ore rimaste
            ordinarie.
          </p>
        </section>

        <NameSection title="Luoghi salvati" items={places} onRename={(n) => rename('place', n)} onDelete={(n) => remove('place', n)} />
        <NameSection title="Persone salvate" items={people} onRename={(n) => rename('person', n)} onDelete={(n) => remove('person', n)} />

        <section className="card">
          <h3>Backup</h3>
          <p className="hint">
            Ultimo backup: <b>{settings.lastBackupAt ? dateTimeLabel(settings.lastBackupAt) : 'mai'}</b>
          </p>
          <button className="btn btn-big btn-primary full" onClick={doExport}>
            ⇪ Esporta backup
          </button>
          <button className="btn btn-big full" onClick={() => fileRef.current?.click()}>
            ⇩ Importa backup
          </button>
          <input ref={fileRef} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          <p className="hint">Salva il file su Drive o invialo a te stesso. Con “Importa” scegli il file e confermi prima di sovrascrivere.</p>
        </section>

        <section className="card warn-card">
          <h3>⚠️ Dove sono i tuoi dati</h3>
          <p>
            I dati restano <b>solo su questo telefono</b>, dentro Chrome. <b>Disinstallare l’app</b>, cancellare i dati del sito o “Cancella
            dati di navigazione → Cookie e dati dei siti” <b>cancella tutto</b>. Fai un backup regolarmente.
          </p>
          <p className="hint">
            Archiviazione persistente:{' '}
            <b>{persisted === null ? 'non disponibile' : persisted ? 'attiva (il browser non cancellerà i dati per liberare spazio)' : 'non concessa'}</b>
          </p>
        </section>

        {install && (
          <section className="card">
            <h3>Installa</h3>
            <button className="btn btn-big full" onClick={install}>
              📲 Installa l’app sul telefono
            </button>
          </section>
        )}

        <p className="version">
          Ore di Lavoro v{__APP_VERSION__} · build {shortDate(__BUILD_DATE__.slice(0, 10))}
        </p>
        <div className="bottom-spacer" />
      </div>
    </div>
  )
}

function RuleRow(props: {
  label: string
  unit: string
  enabled: boolean
  hours: number
  onChange: (v: { enabled: boolean; hours: number }) => void
}) {
  const [text, setText] = useState(String(props.hours).replace('.', ','))
  useEffect(() => setText(String(props.hours).replace('.', ',')), [props.hours])
  const commit = () => {
    const v = Number(text.replace(',', '.'))
    if (Number.isFinite(v) && v >= 0 && v <= 168) props.onChange({ enabled: props.enabled, hours: v })
    else setText(String(props.hours).replace('.', ','))
  }
  return (
    <div className="rule">
      <label className="toggle-row">
        <span>{props.label}</span>
        <input type="checkbox" className="switch" checked={props.enabled} onChange={(e) => props.onChange({ enabled: e.target.checked, hours: props.hours })} />
      </label>
      {props.enabled && (
        <div className="rule-value">
          <input
            className="input num-input"
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
          <span>{props.unit}</span>
        </div>
      )}
    </div>
  )
}

function NameSection({ title, items, onRename, onDelete }: { title: string; items: NameStat[]; onRename: (n: string) => void; onDelete: (n: string) => void }) {
  const [open, setOpen] = useState(false)
  const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name, 'it'))
  return (
    <section className="card">
      <button className="section-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <h3>
          {title} <span className="count">{items.length}</span>
        </h3>
        <span>{open ? '▲' : '▼'}</span>
      </button>
      {open &&
        (sorted.length === 0 ? (
          <p className="hint">Ancora nessuno: si aggiungono da soli quando li usi in un turno.</p>
        ) : (
          <ul className="name-list">
            {sorted.map((s) => (
              <li key={s.name}>
                <span className="name">
                  {s.name}
                  <small>
                    {s.count} turn{s.count === 1 ? 'o' : 'i'} · ultimo {shortDate(s.lastUsed)}
                  </small>
                </span>
                <button className="icon-btn" aria-label={`Rinomina ${s.name}`} onClick={() => onRename(s.name)}>
                  ✎
                </button>
                <button className="icon-btn danger" aria-label={`Elimina ${s.name}`} onClick={() => onDelete(s.name)}>
                  🗑
                </button>
              </li>
            ))}
          </ul>
        ))}
    </section>
  )
}
