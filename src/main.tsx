import { createRoot } from 'react-dom/client'
import App from './App'
import { DialogProvider } from './components/Dialogs'
import { ensureSettings } from './db'
import './styles.css'

// Chiede al browser di non cancellare mai i dati per liberare spazio.
async function requestPersistence(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null
  try {
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return null
  }
}

async function start() {
  const [persisted] = await Promise.all([requestPersistence(), ensureSettings()])
  // NB: niente <StrictMode>: in sviluppo duplica gli effetti e falserebbe la history del tasto Indietro.
  createRoot(document.getElementById('root')!).render(
    <DialogProvider>
      <App persisted={persisted} />
    </DialogProvider>,
  )
}

void start()
