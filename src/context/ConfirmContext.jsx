import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

const ConfirmContext = createContext(null)

export function ConfirmProvider({ children }) {
  const [dlg, setDlg] = useState(null)
  const resolver = useRef(null)

  const close = useCallback(result => {
    resolver.current?.(result)
    resolver.current = null
    setDlg(null)
  }, [])

  const confirm = useCallback(opts => {
    const cfg = typeof opts === 'string' ? { message: opts } : opts
    return new Promise(resolve => {
      resolver.current = resolve
      setDlg({
        title: cfg.title || 'Confirm action',
        message: cfg.message || 'Are you sure?',
        confirmText: cfg.confirmText || 'Confirm',
        cancelText: cfg.cancelText || 'Cancel',
        danger: Boolean(cfg.danger),
      })
    })
  }, [])

  useEffect(() => {
    if (!dlg) return
    const onKey = e => {
      if (e.key === 'Escape') close(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dlg, close])

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dlg && (
        <div className="modal-backdrop" onClick={() => close(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            onClick={e => e.stopPropagation()}
          >
            <h3 id="confirm-title">{dlg.title}</h3>
            <p className="mute">{dlg.message}</p>
            <div className="modal-actions">
              <button type="button" onClick={() => close(false)}>{dlg.cancelText}</button>
              <button
                type="button"
                className={dlg.danger ? 'btn-danger' : 'p'}
                onClick={() => close(true)}
              >
                {dlg.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  return useContext(ConfirmContext)
}
