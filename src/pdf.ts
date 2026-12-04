import { jsPDF } from 'jspdf'
import autoTable, { type RowInput } from 'jspdf-autotable'
import { todayISO, weekdayMon0 } from './lib/dates'
import { formatDuration, monthLabel, rangeLabel, shortDate, WEEKDAYS_SHORT, type DurationFormat } from './lib/format'
import type { MonthSummary, PlaceGroup } from './lib/month'
import { crossesMidnight } from './lib/time'

// I font standard del PDF usano la codifica WinAnsi: niente caratteri fuori Latin-1.
const safe = (s: string) => s.replace(/[–—]/g, '-').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/−/g, '-')

/** Una riga per luogo: "Luogo 1: Daniele, Greg, Lore". */
const groupsText = (groups: PlaceGroup[]) =>
  groups.map((g) => [g.place, g.people.join(', ')].filter(Boolean).join(': ')).join('\n')

export function buildMonthPdf(m: MonthSummary, name: string, fmt: DurationFormat): Blob {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const title = `Riepilogo ore - ${monthLabel(m.year, m.month0)}`
  const hasName = Boolean(name.trim())

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(safe(title), 14, 16)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  if (hasName) doc.text(safe(name.trim()), 14, 23)

  const body: RowInput[] = []
  m.weeks.forEach((w, i) => {
    const days = w.monthDays
    if (!days.length) return
    body.push([
      {
        content: safe(`Settimana ${i + 1}: ${rangeLabel(days[0].date, days[days.length - 1].date)}`),
        colSpan: 4,
        styles: { fillColor: [228, 233, 242], fontStyle: 'bold' },
      },
    ])
    const worked = days.filter((x) => x.shifts.length)
    if (!worked.length) {
      body.push([{ content: 'Nessun turno', colSpan: 4, styles: { textColor: 140, fontStyle: 'italic' } }])
    }
    for (const day of worked) {
      const times = day.shifts
        .map((s) => `${s.start}-${s.end}${crossesMidnight(s.start, s.end) ? ' (+1)' : ''}${s.breakMin ? ` p.${s.breakMin}'` : ''}`)
        .join('\n')
      body.push([
        safe(`${WEEKDAYS_SHORT[weekdayMon0(day.date)]} ${shortDate(day.date)}`),
        times,
        safe(groupsText(day.groups)),
        formatDuration(day.minutes, fmt),
      ])
    }
    body.push([
      { content: 'Totale settimana', colSpan: 3, styles: { fontStyle: 'bold', halign: 'right' } },
      { content: formatDuration(w.minutes, fmt), styles: { fontStyle: 'bold' } },
    ])
  })

  autoTable(doc, {
    startY: hasName ? 29 : 23,
    head: [['Data', 'Turni', 'Luogo e persone', 'Ore']],
    body,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.8, valign: 'top', lineColor: [200, 200, 200], lineWidth: 0.1 },
    headStyles: { fillColor: [40, 52, 72], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 26 },
      1: { cellWidth: 36 },
      3: { cellWidth: 20, halign: 'right' },
    },
    didDrawPage: () => {
      doc.setFontSize(8)
      doc.setTextColor(140)
      doc.text(safe(`${title} - pag. ${doc.getNumberOfPages()}`), 14, doc.internal.pageSize.getHeight() - 8)
      doc.setTextColor(0)
    },
  })

  // Totale del mese
  const last = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
  autoTable(doc, {
    startY: last.finalY + 6,
    body: [[safe(`Totale ore ${monthLabel(m.year, m.month0)}`), formatDuration(m.minutes, fmt)]],
    theme: 'grid',
    tableWidth: 110,
    styles: { font: 'helvetica', fontSize: 12, fontStyle: 'bold', cellPadding: 3 },
    columnStyles: { 0: { fillColor: [40, 52, 72], textColor: 255 }, 1: { halign: 'center' } },
  })

  doc.setFontSize(8)
  doc.setTextColor(140)
  doc.text(safe(`Generato il ${shortDate(todayISO())} con Ore di Lavoro`), 14, doc.internal.pageSize.getHeight() - 4)
  return doc.output('blob')
}

export function pdfFileName(m: MonthSummary): string {
  return `ore-${m.year}-${String(m.month0 + 1).padStart(2, '0')}.pdf`
}
