import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { api } from './api'
import { useConfirm } from './context/ConfirmContext'
import { useToast } from './context/ToastContext'

export default function SettingsPage({ user, onUserUpdate }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [name, setName] = useState(user.name || '')
  const [defaultLanguage, setDefaultLanguage] = useState(user.default_language || 'auto')
  const [recordingQuality, setRecordingQuality] = useState(user.recording_quality || 'standard')
  const [defaultSpeakers, setDefaultSpeakers] = useState(user.default_speakers || 2)
  const [summaryStyle, setSummaryStyle] = useState(user.summary_style || 'standard')
  const [notificationsEnabled, setNotificationsEnabled] = useState(Boolean(user.notifications_enabled))
  const [busy, setBusy] = useState(false)

  const [curPw, setCurPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [profiles, setProfiles] = useState([])

  useEffect(() => {
    api.listVoiceProfiles().then(setProfiles).catch(() => {})
  }, [])

  async function removeProfile(p) {
    const ok = await confirm({
      title: 'Delete voice profile?',
      message: `Biometric voiceprint for "${p.name}" will be permanently deleted.`,
      confirmText: 'Delete',
      danger: true,
    })
    if (!ok) return
    try {
      await api.deleteVoiceProfile(p.id)
      setProfiles(prev => prev.filter(x => x.id !== p.id))
      toast.success('Voice profile deleted')
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function saveProfile(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const updated = await api.updateProfile({
        name,
        default_language: defaultLanguage,
        recording_quality: recordingQuality,
        default_speakers: Number(defaultSpeakers),
        summary_style: summaryStyle,
        notifications_enabled: notificationsEnabled,
      })
      onUserUpdate(updated)
      toast.success('Settings saved')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function savePassword(e) {
    e.preventDefault()
    setPwBusy(true)
    try {
      await api.changePassword({ current_password: curPw, new_password: newPw })
      setCurPw('')
      setNewPw('')
      toast.success('Password updated')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Settings</h2>
          <p className="mute" style={{ margin: 0 }}>Profile, recording defaults, and password</p>
        </div>
      </div>

      <form className="card" onSubmit={saveProfile}>
        <b>Profile & preferences</b>
        <div className="form-grid">
          <label className="field">
            <span>Email</span>
            <input value={user.email} disabled />
          </label>
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={e => setName(e.target.value)} maxLength={100} />
          </label>
          <label className="field">
            <span>Default language</span>
            <select value={defaultLanguage} onChange={e => setDefaultLanguage(e.target.value)}>
              <option value="auto">Auto (Tamil / Tanglish / English)</option>
              <option value="tanglish">Tanglish</option>
              <option value="ta">Tamil</option>
              <option value="en">English</option>
            </select>
          </label>
          <label className="field">
            <span>Recording quality</span>
            <select value={recordingQuality} onChange={e => setRecordingQuality(e.target.value)}>
              <option value="standard">Standard</option>
              <option value="high">High</option>
            </select>
          </label>
          <label className="field">
            <span>Default speaker count</span>
            <select value={defaultSpeakers} onChange={e => setDefaultSpeakers(+e.target.value)}>
              {[2, 3, 4, 5, 6].map(n => (
                <option key={n} value={n}>{n} speakers</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Default summary style</span>
            <select value={summaryStyle} onChange={e => setSummaryStyle(e.target.value)}>
              <option value="short">Short</option>
              <option value="standard">Standard</option>
              <option value="detailed">Detailed</option>
            </select>
          </label>
        </div>

        <label className="row" style={{ justifyContent: 'flex-start', marginTop: 14 }}>
          <input
            type="checkbox"
            checked={notificationsEnabled}
            onChange={e => setNotificationsEnabled(e.target.checked)}
          />
          <span>Enable in-app notifications</span>
        </label>

        <div style={{ marginTop: 16 }}>
          <button type="submit" className="p" disabled={busy}>
            {busy ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </form>

      <form className="card" onSubmit={savePassword}>
        <b>Change password</b>
        <div className="form-grid">
          <label className="field">
            <span>Current password</span>
            <input
              type="password"
              required
              value={curPw}
              onChange={e => setCurPw(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          <label className="field">
            <span>New password (min 10 chars)</span>
            <input
              type="password"
              required
              minLength={10}
              maxLength={72}
              value={newPw}
              onChange={e => setNewPw(e.target.value)}
              autoComplete="new-password"
            />
          </label>
        </div>
        <div style={{ marginTop: 14 }}>
          <button type="submit" className="p" disabled={pwBusy}>
            {pwBusy ? 'Updating…' : 'Update password'}
          </button>
        </div>
      </form>

      <div className="card">
        <b>Saved voice profiles ({profiles.length})</b>
        <p className="mute" style={{ marginTop: 4, fontSize: 13 }}>
          Consented speaker voiceprints used for automatic recognition in future meetings.
        </p>
        {!profiles.length ? (
          <p className="mute" style={{ marginBottom: 0 }}>No saved voice profiles yet.</p>
        ) : (
          profiles.map(p => (
            <div key={p.id} className="dash-row">
              <div>
                <div style={{ fontWeight: 500 }}>{p.name}</div>
                <div className="mute" style={{ fontSize: 12.5 }}>
                  {p.sample_count} sample(s) · Consented {new Date(p.consent_timestamp * 1000).toLocaleDateString()}
                </div>
              </div>
              <button type="button" className="icon-btn" onClick={() => removeProfile(p)} title="Delete voice profile">
                <Trash2 size={15} />
              </button>
            </div>
          ))
        )}
      </div>
    </>
  )
}
