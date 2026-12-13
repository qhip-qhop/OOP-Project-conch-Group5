import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

type DialogKind = 'confirm' | 'alert'

interface DialogRequest {
  kind: DialogKind
  message: string
  resolve: (confirmed: boolean) => void
}

interface DialogApi {
  confirm: (message: string) => Promise<boolean>
  alert: (message: string) => Promise<void>
}

const DialogContext = createContext<DialogApi | null>(null)

const CLOSE_MS = 200

export function DialogProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<DialogRequest | null>(null)
  const [closing, setClosing] = useState(false)

  const open = useCallback(
    (kind: DialogKind, message: string) =>
      new Promise<boolean>((resolve) => {
        setClosing(false)
        setRequest({ kind, message, resolve })
      }),
    []
  )

  const api = useMemo<DialogApi>(
    () => ({
      confirm: (message) => open('confirm', message),
      alert: (message) => open('alert', message).then(() => undefined),
    }),
    [open]
  )

  // Fade out first, then resolve and unmount
  const close = useCallback(
    (result: boolean) => {
      if (!request || closing) return
      setClosing(true)
      window.setTimeout(() => {
        request.resolve(result)
        setRequest(null)
        setClosing(false)
      }, CLOSE_MS)
    },
    [request, closing]
  )

  useEffect(() => {
    if (!request || closing) return

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') close(true)
      if (e.key === 'Escape') close(false)
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [request, closing, close])

  return (
    <DialogContext.Provider value={api}>
      {children}

      {request && (
        <div
          className={`fixed inset-0 z-[100] flex items-center justify-center bg-black/30 backdrop-blur-sm ${
            closing ? 'dialog-fade-out' : 'dialog-fade-in'
          }`}
        >
          <div
            role="dialog"
            aria-modal="true"
            className={`w-[min(90vw,24rem)] rounded-2xl bg-light-bar dark:bg-dark-bar p-6 font-mono text-light-text dark:text-dark-text shadow-2xl ${
              closing ? 'dialog-card-out' : 'dialog-card-in'
            }`}
          >
            <div className="text-xs lowercase tracking-wider opacity-60">conch</div>

            <p className="mt-3 text-base">{request.message}</p>

            <div className="mt-6 flex justify-end gap-3">
              {request.kind === 'confirm' && (
                <button
                  type="button"
                  onClick={() => close(false)}
                  className="px-4 py-2 rounded-xl bg-light-bg dark:bg-dark-bg cursor-pointer transition-opacity hover:opacity-80"
                >
                  Cancel
                </button>
              )}

              <button
                type="button"
                autoFocus
                onClick={() => close(true)}
                className="px-4 py-2 rounded-xl bg-light-text dark:bg-dark-text text-light-bg dark:text-dark-bg font-bold cursor-pointer transition-opacity hover:opacity-90"
              >
                {request.kind === 'confirm' ? 'Confirm' : 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  )
}

export function useDialog(): DialogApi {
  const ctx = useContext(DialogContext)
  if (!ctx) throw new Error('useDialog must be used inside DialogProvider')
  return ctx
}
