import { jsPDF } from 'jspdf'
import autoTable, { type RowInput } from 'jspdf-autotable'
import { todayISO, weekdayMon0 } from './lib/dates'
import { formatDuration, monthLabel, rangeLabel, shortDate, WEEKDAYS_SHORT, type DurationFormat } from './lib/format'
import type { MonthSummary } from './lib/month'
import type { OvertimeRules } from './lib/overtime'
import { crossesMidnight } from './lib/time'

// I font standard del PDF usano la codifica WinAnsi: niente caratteri fuori Latin-1.
const safe = (s: string) => s.replace(/[–—]/g, '-').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/−/g, '-')

function rulesText(r: OvertimeRules): string {
  const parts: string[] = []
  if (r.daily.enabled) parts.push(`oltre ${String(r.daily.hours).replace('.', ',')}h al giorno`)
  if (r.weekly.enabled) parts.push(`oltre ${String(r.weekly.hours).replace('.', ',')}h a settimana`)
  if (r.weekendAll) parts.push('sabato e domenica')
  return parts.length ? `Straordinari: ${parts.join(', ')}.` : 'Nessuna regola di straordinario attiva.'
}

export function buildMonthPdf(m: MonthSummary, name: string, fmt: DurationFormat, rules: OvertimeRules): Blob {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const d = (min: number) => (min ? formatDuration(min, fmt) : '')
  const title = `Riepilogo ore - ${monthLabel(m.year, m.month0)}`

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(safe(title), 14, 16)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  if (name.trim()) doc.text(safe(name.trim()), 14, 23)
  doc.setTextColor(110)
  doc.text(safe(`${rulesText(rules)}  Formato ore: ${fmt === 'decimal' ? 'decimale' : 'ore e minuti'}.`), 14, name.trim() ? 28 : 23)
  doc.setTextColor(0)

  const body: RowInput[] = []
  m.weeks.forEach((w, i) => {
    const days = w.monthDays
    if (!days.length) return
    const from = days[0].date
    const to = days[days.length - 1].date
    body.push([
      {
        content: safe(`Settimana ${i + 1}: ${rangeLabel(from, to)}`),
        colSpan: 6,
        styles: { fillColor: [228, 233, 242], fontStyle: 'bold' },
      },
    ])
    const worked = days.filter((x) => x.shifts.length)
    if (!worked.length) {
      body.push([{ content: 'Nessun turno', colSpan: 6, styles: { textColor: 140, fontStyle: 'italic' } }])
    }
    for (const day of worked) {
      const times = day.shifts
        .map((s) => `${s.start}-${s.end}${crossesMidnight(s.start, s.end) ? ' (+1)' : ''}${s.breakMin ? ` p.${s.breakMin}'` : ''}`)
        .join('\n')
      const wd = WEEKDAYS_SHORT[weekdayMon0(day.date)]
      body.push([
        safe(`${wd} ${shortDate(day.date)}`),
        times,
        safe(day.places.join(', ')),
        safe(day.people.join(', ')),
        d(day.split.total),
        d(day.split.overtime),
      ])
    }
    body.push([
      { content: safe(`Subtotale settimana - ordinarie ${formatDuration(w.total.ordinary, fmt)}`), colSpan: 4, styles: { fontStyle: 'bold', halign: 'right' } },
      { content: formatDuration(w.total.total, fmt), styles: { fontStyle: 'bold' } },
      { content: d(w.total.overtime), styles: { fontStyle: 'bold' } },
    ])
  })

  autoTable(doc, {
    startY: name.trim() ? 33 : 28,
    head: [['Data', 'Turni', 'Luogo', 'Persone', 'Ore', 'Straord.']],
    body,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.6, valign: 'top', lineColor: [200, 200, 200], lineWidth: 0.1 },
    headStyles: { fillColor: [40, 52, 72], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 24 },
      1: { cellWidth: 34 },
      4: { cellWidth: 17, halign: 'right' },
      5: { cellWidth: 17, halign: 'right' },
    },
    didDrawPage: () => {
      const page = doc.getNumberOfPages()
      doc.setFontSize(8)
      doc.setTextColor(140)
      doc.text(safe(`${title} - pag. ${page}`), 14, doc.internal.pageSize.getHeight() - 8)
      doc.setTextColor(0)
    },
  })

  // Totale del mese
  const last = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
  autoTable(doc, {
    startY: last.finalY + 6,
    head: [[{ content: safe(`Totale ${monthLabel(m.year, m.month0)}`), colSpan: 3 }]],
    body: [
      ['Ore ordinarie', 'Ore straordinarie', 'Ore totali'],
      [
        formatDuration(m.total.ordinary, fmt),
        formatDuration(m.total.overtime, fmt),
        formatDuration(m.total.total, fmt),
      ],
    ],
    theme: 'grid',
    tableWidth: 120,
    styles: { font: 'helvetica', fontSize: 10, halign: 'center' },
    headStyles: { fillColor: [40, 52, 72], textColor: 255 },
    bodyStyles: { fontStyle: 'bold' },
  })

  doc.setFontSize(8)
  doc.setTextColor(140)
  doc.text(safe(`Generato il ${shortDate(todayISO())} con Ore di Lavoro`), 14, doc.internal.pageSize.getHeight() - 4)
  return doc.output('blob')
}

export function pdfFileName(m: MonthSummary): string {
  return `ore-${m.year}-${String(m.month0 + 1).padStart(2, '0')}.pdf`
}
