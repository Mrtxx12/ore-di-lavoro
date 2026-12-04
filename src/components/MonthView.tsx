import { todayISO, type ISODate } from '../lib/dates'
import { dayLabel, formatDuration, monthLabel, rangeLabel } from '../lib/format'
import type { MonthSummary } from '../lib/month'
import type { DurationFormat } from '../lib/format'

interface Props {
  month: MonthSummary | undefined
  fmt: DurationFormat
  onPrev: () => void
  onNext: () => void
  onToday: () => void
  onOpenDay: (d: ISODate) => void
}

export function MonthView({ month, fmt, onPrev, onNext, onToday, onOpenDay }: Props) {
  const today = todayISO()
  if (!month) return <div className="loading">Caricamento…</div>
  const t = month.total
  return (
    <>
      <header className="topbar month-bar">
        <button className="icon-btn big" aria-label="Mese precedente" onClick={onPrev}>
          ‹
        </button>
        <div className="topbar-title">
          <div className="month-title">{monthLabel(month.year, month.month0)}</div>
        </div>
        <button className="icon-btn big" aria-label="Mese successivo" onClick={onNext}>
          ›
        </button>
        <button className="btn btn-small" onClick={onToday}>
          Oggi
        </button>
      </header>

      <div className="card month-total">
        <div className="month-total-label">Totale mese</div>
        <div className="big-number">{formatDuration(t.total, fmt)}</div>
        <div className="split-line">
          <span>Ordinarie {formatDuration(t.ordinary, fmt)}</span>
          <span className={t.overtime ? 'ot' : ''}>Straordinarie {formatDuration(t.overtime, fmt)}</span>
        </div>
      </div>

      {month.weeks.map((w) => {
        const days = w.monthDays
        return (
          <section key={w.start} className="week">
            <header className="week-head">
              <span>{rangeLabel(days[0].date, days[days.length - 1].date)}</span>
              <span className="week-total">
                {formatDuration(w.total.total, fmt)}
                {w.total.overtime > 0 && <small className="ot"> · str. {formatDuration(w.total.overtime, fmt)}</small>}
              </span>
            </header>
            <ul className="days">
              {days.map((d) => {
                const preview = [d.places.join(', '), d.people.join(', ')].filter(Boolean).join(' · ')
                return (
                  <li key={d.date}>
                    <button
                      className={`day-row ${d.weekend ? 'weekend' : ''} ${d.date === today ? 'today' : ''} ${d.shifts.length ? '' : 'empty-day'}`}
                      onClick={() => onOpenDay(d.date)}
                    >
                      <span className="day-label">{dayLabel(d.date)}</span>
                      <span className="day-preview">{preview || (d.shifts.length ? `${d.shifts.length} turn${d.shifts.length > 1 ? 'i' : 'o'}` : '')}</span>
                      <span className="day-hours">
                        {d.split.total ? formatDuration(d.split.total, fmt) : '—'}
                        {d.split.overtime > 0 && <small className="ot">+{formatDuration(d.split.overtime, fmt)}</small>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </>
  )
}
