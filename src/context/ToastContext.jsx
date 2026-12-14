import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

let nextId = 1

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])

  const dismiss = useCallback(id => {
    setItems(prev => prev.filter(x => x.id !== id))
  }, [])

  const push = useCallback((type, message) => {
    const id = nextId++
    setItems(prev => [...prev.slice(-4), { id, type, message }])
    setTimeout(() => dismiss(id), 4200)
  }, [dismiss])

  const toast = useMemo(() => ({
    success: msg => push('success', msg),
    error: msg => push('error', msg),
    info: msg => push('info', msg),
  }), [push])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-stack" role="region" aria-label="Notifications">
        {items.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`} role="status">
            {t.type === 'success' && <CheckCircle2 size={18} />}
            {t.type === 'error' && <AlertCircle size={18} />}
            {t.type === 'info' && <Info size={18} />}
            <span className="toast-msg">{t.message}</span>
            <button type="button" className="icon-btn" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
