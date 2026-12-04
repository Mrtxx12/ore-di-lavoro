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
        <div className="big-number">{formatDuration(month.minutes, fmt)}</div>
      </div>

      {month.weeks.map((w) => {
        const days = w.monthDays
        return (
          <section key={w.start} className="week">
            <header className="week-head">
              <span>{rangeLabel(days[0].date, days[days.length - 1].date)}</span>
              <span className="week-total">{formatDuration(w.minutes, fmt)}</span>
            </header>
            <ul className="days">
              {days.map((d) => {
                return (
                  <li key={d.date}>
                    <button
                      className={`day-row ${d.weekend ? 'weekend' : ''} ${d.date === today ? 'today' : ''} ${d.shifts.length ? '' : 'empty-day'}`}
                      onClick={() => onOpenDay(d.date)}
                    >
                      <span className="day-label">{dayLabel(d.date)}</span>
                      <span className="day-preview">
                        {d.groups.length
                          ? d.groups.map((g, i) => (
                              <span key={i} className="group-line">
                                {g.place && <b>{g.place}</b>}
                                {g.place && g.people.length > 0 && ': '}
                                {g.people.join(', ')}
                              </span>
                            ))
                          : d.shifts.length
                            ? `${d.shifts.length} turn${d.shifts.length > 1 ? 'i' : 'o'}`
                            : ''}
                      </span>
                      <span className="day-hours">{d.minutes ? formatDuration(d.minutes, fmt) : '—'}</span>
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
