// Conferme, richieste di testo e notifiche ("toast"), con API a promessa.

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useBackLayer } from '../hooks/useBackLayer'

interface ConfirmOpts {
  title: string
  message?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}
interface PromptOpts {
  title: string
  message?: ReactNode
  initial?: string
  confirmLabel?: string
  placeholder?: string
}

type Pending =
  | { kind: 'confirm'; opts: ConfirmOpts; resolve: (v: boolean) => void }
  | { kind: 'prompt'; opts: PromptOpts; resolve: (v: string | null) => void }

interface Ctx {
  confirm: (o: ConfirmOpts) => Promise<boolean>
  prompt: (o: PromptOpts) => Promise<string | null>
  toast: (msg: string) => void
}

const DialogCtx = createContext<Ctx | null>(null)

export function useDialogs(): Ctx {
  const c = useContext(DialogCtx)
  if (!c) throw new Error('DialogProvider mancante')
  return c
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const toastTimer = useRef<number>(undefined)

  const confirm = useCallback(
    (opts: ConfirmOpts) => new Promise<boolean>((resolve) => setPending({ kind: 'confirm', opts, resolve })),
    [],
  )
  const prompt = useCallback(
    (opts: PromptOpts) => new Promise<string | null>((resolve) => setPending({ kind: 'prompt', opts, resolve })),
    [],
  )
  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 3200)
  }, [])

  const close = (value: boolean | string | null) => {
    if (!pending) return
    if (pending.kind === 'confirm') pending.resolve(Boolean(value))
    else pending.resolve(typeof value === 'string' ? value : null)
    setPending(null)
  }

  return (
    <DialogCtx.Provider value={{ confirm, prompt, toast }}>
      {children}
      {pending && <DialogView pending={pending} onClose={close} />}
      {toastMsg && (
        <div className="toast" role="status" onClick={() => setToastMsg(null)}>
          {toastMsg}
        </div>
      )}
    </DialogCtx.Provider>
  )
}

function DialogView({ pending, onClose }: { pending: Pending; onClose: (v: boolean | string | null) => void }) {
  const [text, setText] = useState(pending.kind === 'prompt' ? (pending.opts.initial ?? '') : '')
  const inputRef = useRef<HTMLInputElement>(null)
  useBackLayer(true, () => onClose(pending.kind === 'prompt' ? null : false))
  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])
  const o = pending.opts
  const isConfirm = pending.kind === 'confirm'
  const danger = isConfirm && pending.opts.danger
  return (
    <div className="modal-backdrop" onClick={() => onClose(isConfirm ? false : null)}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h2>{o.title}</h2>
        {o.message && <div className="modal-msg">{o.message}</div>}
        {!isConfirm && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              onClose(text.trim() || null)
            }}
          >
            <input
              ref={inputRef}
              className="input"
              value={text}
              placeholder={(pending.opts as PromptOpts).placeholder}
              onChange={(e) => setText(e.target.value)}
            />
          </form>
        )}
        <div className="modal-actions">
          <button className="btn" onClick={() => onClose(isConfirm ? false : null)}>
            {(isConfirm && pending.opts.cancelLabel) || 'Annulla'}
          </button>
          <button
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => onClose(isConfirm ? true : text.trim() || null)}
          >
            {o.confirmLabel || 'OK'}
          </button>
        </div>
      </div>
    </div>
  )
}
