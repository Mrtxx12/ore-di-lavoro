import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db, saveSettings, shiftsBetween, useSettings } from './db'
import { DayDetail } from './components/DayDetail'
import { useDialogs } from './components/Dialogs'
import { MonthView } from './components/MonthView'
import { SettingsView } from './components/SettingsView'
import { UpdateBanner } from './components/UpdateBanner'
import { exportBackup } from './backup'
import { useSuggestions } from './hooks/useSuggestions'
import { addMonths, monthGridRange, monthOf, todayISO, type ISODate } from './lib/dates'
import { buildMonth } from './lib/month'
import { buildMonthPdf, pdfFileName } from './pdf'
import { shareOrDownload } from './share'
import { monthLabel } from './lib/format'

const DAY = 86_400_000
const BACKUP_EVERY_DAYS = 30

export default function App({ persisted }: { persisted: boolean | null }) {
  const settings = useSettings()
  const { toast } = useDialogs()
  const [{ year, month0 }, setMonth] = useState(() => monthOf(todayISO()))
  const [openDay, setOpenDay] = useState<ISODate | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const suggestions = useSuggestions(settings)
  const totalShifts = useLiveQuery(() => db.shifts.count(), [])

  const { from, to } = monthGridRange(year, month0)
  const gridShifts = useLiveQuery(() => shiftsBetween(from, to), [from, to])
  const month = useMemo(
    () => (gridShifts && settings ? buildMonth(year, month0, gridShifts, settings.rules) : undefined),
    [gridShifts, settings, year, month0],
  )

  // Se dal dettaglio passo a un giorno di un altro mese, segue anche la vista del mese.
  useEffect(() => {
    if (!openDay) return
    const m = monthOf(openDay)
    if (m.year !== year || m.month0 !== month0) setMonth(m)
  }, [openDay, year, month0])

  const exportPdf = async () => {
    if (!month || !settings) return
    const blob = buildMonthPdf(month, settings.name, settings.durationFormat, settings.rules)
    const file = new File([blob], pdfFileName(month), { type: 'application/pdf' })
    const r = await shareOrDownload([file], `Ore ${monthLabel(year, month0)}`)
    if (r === 'downloaded') toast('PDF scaricato nella cartella Download')
  }

  const now = Date.now()
  const showBackupReminder =
    !!settings &&
    (totalShifts ?? 0) > 0 &&
    now - (settings.lastBackupAt ?? settings.firstUseAt) > BACKUP_EVERY_DAYS * DAY &&
    (!settings.backupSnoozeUntil || now > settings.backupSnoozeUntil)

  if (!settings) return <div className="loading">Caricamento…</div>

  return (
    <div className="app">
      <UpdateBanner />
      <main className="month-scroll">
        {showBackupReminder && (
          <div className="banner">
            <span>
              💾 {settings.lastBackupAt ? `Ultimo backup oltre ${BACKUP_EVERY_DAYS} giorni fa.` : 'Non hai ancora fatto un backup.'}
            </span>
            <div className="banner-actions">
              <button className="btn btn-small" onClick={() => saveSettings({ backupSnoozeUntil: now + 7 * DAY })}>
                Più tardi
              </button>
              <button
                className="btn btn-small btn-primary"
                onClick={async () => {
                  const r = await exportBackup()
                  if (r !== 'cancelled') toast('Backup fatto, grazie!')
                }}
              >
                Fai backup
              </button>
            </div>
          </div>
        )}
        <MonthView
          month={month}
          fmt={settings.durationFormat}
          onPrev={() => setMonth(addMonths(year, month0, -1))}
          onNext={() => setMonth(addMonths(year, month0, 1))}
          onToday={() => setMonth(monthOf(todayISO()))}
          onOpenDay={setOpenDay}
        />
        <div className="bottom-spacer" />
      </main>

      <footer className="bottombar">
        <button className="btn btn-big" onClick={() => setSettingsOpen(true)}>
          ⚙ Impostazioni
        </button>
        <button className="btn btn-big btn-primary" onClick={exportPdf} disabled={!month}>
          ⇪ Esporta PDF
        </button>
      </footer>

      {openDay && (
        <DayDetail
          date={openDay}
          settings={settings}
          places={suggestions.places}
          people={suggestions.people}
          onChangeDate={setOpenDay}
          onClose={() => setOpenDay(null)}
        />
      )}
      {settingsOpen && (
        <SettingsView
          settings={settings}
          places={suggestions.places}
          people={suggestions.people}
          persisted={persisted}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}
