import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'

export function LoadingState({ label = 'Loading…', lines = 3 }) {
  return (
    <div className="card state-card" aria-busy="true">
      <div className="skel-lines">
        {Array.from({ length: lines }).map((_, i) => (
          <div key={i} className="skel-bar" style={{ width: `${92 - i * 14}%` }} />
        ))}
      </div>
      <p className="mute" style={{ marginTop: 12, marginBottom: 0 }}>{label}</p>
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="card state-empty">
      <div className="state-icon">
        <Icon size={26} />
      </div>
      <h3>{title}</h3>
      {description && <p className="mute">{description}</p>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="card state-empty" role="alert">
      <div className="state-icon state-icon-err">
        <AlertTriangle size={26} />
      </div>
      <h3>{title}</h3>
      {message && <p className="err">{message}</p>}
      {onRetry && (
        <button type="button" className="p" onClick={onRetry} style={{ marginTop: 12 }}>
          <RefreshCw size={15} /> Try again
        </button>
      )}
    </div>
  )
}
