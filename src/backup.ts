import { allShifts, getSettings, replaceAll, saveSettings } from './db'
import { makeBackup, parseBackup, type BackupFile } from './lib/backupFormat'
import { todayISO } from './lib/dates'
import { shareOrDownload, type ShareResult } from './share'

export async function exportBackup(): Promise<ShareResult> {
  const [settings, shifts] = await Promise.all([getSettings(), allShifts()])
  const json = JSON.stringify(makeBackup(settings, shifts), null, 1)
  const base = `ore-di-lavoro-backup-${todayISO()}`
  // Chrome Android non condivide file .json: in quel caso si usa .txt (stesso contenuto,
  // l'importazione accetta entrambi).
  const result = await shareOrDownload(
    [
      new File([json], `${base}.json`, { type: 'application/json' }),
      new File([json], `${base}.txt`, { type: 'text/plain' }),
    ],
    'Backup Ore di Lavoro',
  )
  if (result !== 'cancelled') await saveSettings({ lastBackupAt: Date.now(), backupSnoozeUntil: null })
  return result
}

export async function readBackupFile(file: File): Promise<BackupFile> {
  return parseBackup(await file.text())
}

export async function importBackup(backup: BackupFile): Promise<void> {
  await replaceAll(backup.settings, backup.shifts)
}
