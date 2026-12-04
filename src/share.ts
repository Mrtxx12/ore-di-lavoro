// Condivisione file: menu di condivisione di Android (Web Share API con file) se disponibile,
// altrimenti download classico.

export type ShareResult = 'shared' | 'downloaded' | 'cancelled'

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

function canShareFile(file: File): boolean {
  try {
    return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
  } catch {
    return false
  }
}

/**
 * Prova a condividere i file candidati nell'ordine dato (il primo che il browser accetta),
 * altrimenti scarica il primo. Va chiamata subito dopo un tocco dell'utente.
 */
export async function shareOrDownload(candidates: File[], title: string): Promise<ShareResult> {
  const file = candidates.find(canShareFile)
  if (file) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
      // NotAllowedError (attivazione utente scaduta) o altro: ripiega sul download
    }
  }
  download(candidates[0], candidates[0].name)
  return 'downloaded'
}
