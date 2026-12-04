// "Nuova versione disponibile – Aggiorna". Il service worker aggiorna solo i file dell'app:
// IndexedDB (i tuoi dati) non viene toccato.

import { useRegisterSW } from 'virtual:pwa-register/react'

export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return
      // Controlla nuove versioni ogni ora e quando l'app torna in primo piano.
      const check = () => navigator.onLine && reg.update().catch(() => {})
      setInterval(check, 60 * 60 * 1000)
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    },
  })

  if (!needRefresh) return null
  return (
    <div className="update-banner" role="alert">
      <span>Nuova versione disponibile</span>
      <button className="btn btn-small" onClick={() => setNeedRefresh(false)}>
        Più tardi
      </button>
      <button className="btn btn-small btn-primary" onClick={() => updateServiceWorker(true)}>
        Aggiorna
      </button>
    </div>
  )
}
