// Tasto/gesto "Indietro" di Android: ogni livello aperto (dettaglio giorno, impostazioni,
// modale) aggiunge una voce alla history. "Indietro" chiude il livello più in alto;
// dalla vista del mese, "Indietro" esce dall'app come al solito.

import { useEffect, useRef } from 'react'

interface Layer {
  close: () => void
}

const stack: Layer[] = []
let ignorePops = 0

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (ignorePops > 0) {
      ignorePops--
      return
    }
    const top = stack.pop()
    top?.close()
  })
}

/**
 * Registra un livello finché `active` è vero.
 * - Chiuso con "Indietro": la voce di history è già stata consumata dal browser.
 * - Chiuso dall'interfaccia (es. tasto ✕): rimuoviamo noi la voce con history.back().
 */
export function useBackLayer(active: boolean, onClose: () => void) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!active) return
    const layer: Layer = { close: () => closeRef.current() }
    stack.push(layer)
    history.pushState({ oreLayer: stack.length }, '')
    return () => {
      const i = stack.indexOf(layer)
      if (i >= 0) {
        stack.splice(i, 1)
        ignorePops++
        history.back()
      }
    }
  }, [active])
}
