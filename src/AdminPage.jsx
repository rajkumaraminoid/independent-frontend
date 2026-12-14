import { useEffect, useState } from 'react'
import { KeyRound, Shield, UserPlus } from 'lucide-react'
import { api } from './api'
import { ErrorState, LoadingState } from './components/States'
import { useToast } from './context/ToastContext'

export default function AdminPage() {
  const toast = useToast()
  const [users, setUsers] = useState(null)
  const [usage, setUsage] = useState([])
  const [logs, setLogs] = useState([])
  const [providers, setProviders] = useState(null)
  const [org, setOrg] = useState({ recording_notice_enabled: false, recording_notice_text: '', retention_days: 0 })
  const [err, setErr] = useState('')

  const [newUser, setNewUser] = useState({ email: '', name: '', password: '', role: 'member' })
  const [resetPw, setResetPw] = useState({})

  const loadAll = async () => {
    setErr('')
    try {
      const [u, us, lg, pr, og] = await Promise.all([
        api.adminUsers(),
        api.adminUsage(),
        api.adminAuditLogs(),
        api.adminProviders(),
        api.orgSettings(),
      ])
      setUsers(u)
      setUsage(us)
      setLogs(lg)
      setProviders(pr)
      setOrg(og)
    } catch (e) {
      setErr(e.message)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  async function createUser(e) {
    e.preventDefault()
    try {
      await api.adminCreateUser(newUser)
      setNewUser({ email: '', name: '', password: '', role: 'member' })
      toast.success('User created')
      loadAll()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function patchUser(uid, patch) {
    try {
      await api.adminPatchUser(uid, patch)
      toast.success('User updated')
      loadAll()
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function saveOrg(e) {
    e.preventDefault()
    try {
      const updated = await api.updateOrgSettings(org)
      setOrg(updated)
      toast.success('Organisation settings saved')
    } catch (err) {
      toast.error(err.message)
    }
  }

  if (err && !users) return <ErrorState message={err} onRetry={loadAll} />
  if (!users) return <LoadingState label="Loading admin console…" />

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Admin</h2>
          <p className="mute" style={{ margin: 0 }}>Users, retention, audit logs, usage, and provider status</p>
        </div>
      </div>

      {providers && (
        <div className="chart-grid">
          <div className="card">
            <b className="row" style={{ justifyContent: 'flex-start' }}><Shield size={16} /> Speech-to-Text (STT)</b>
            <p className="mute" style={{ margin: '6px 0' }}>
              Provider: {providers.stt.provider} · Model: {providers.stt.model}
            </p>
            <span className={`badge ${providers.stt.configured ? 'b-Done' : 'b-Failed'}`}>
              Configured: {providers.stt.configured ? 'Yes' : 'No'}
            </span>
          </div>
          <div className="card">
            <b className="row" style={{ justifyContent: 'flex-start' }}><Shield size={16} /> Summary LLM</b>
            <p className="mute" style={{ margin: '6px 0' }}>
              Provider: {providers.llm.provider} · Model: {providers.llm.model || 'Not set'}
            </p>
            <span className={`badge ${providers.llm.configured ? 'b-Done' : 'b-Failed'}`}>
              Configured: {providers.llm.configured ? 'Yes' : 'No'}
            </span>
          </div>
        </div>
      )}

      <form className="card" onSubmit={saveOrg}>
        <b>Organisation & retention settings</b>
        <label className="row" style={{ justifyContent: 'flex-start', marginTop: 10 }}>
          <input
            type="checkbox"
            checked={org.recording_notice_enabled}
            onChange={e => setOrg({ ...org, recording_notice_enabled: e.target.checked })}
          />
          <span>Show recording notice banner on Record page</span>
        </label>
        <div className="form-grid" style={{ marginTop: 10 }}>
          <label className="field">
            <span>Recording notice text</span>
            <input
              value={org.recording_notice_text}
              onChange={e => setOrg({ ...org, recording_notice_text: e.target.value })}
              maxLength={500}
            />
          </label>
          <label className="field">
            <span>Retention days (0 = keep forever)</span>
            <input
              type="number"
              min={0}
              max={3650}
              value={org.retention_days ?? 0}
              onChange={e => setOrg({ ...org, retention_days: Number(e.target.value) })}
            />
          </label>
        </div>
        <div style={{ marginTop: 12 }}>
          <button type="submit" className="p btn-sm">Save organisation settings</button>
        </div>
      </form>

      <form className="card" onSubmit={createUser}>
        <b className="row" style={{ justifyContent: 'flex-start' }}><UserPlus size={16} /> Create user</b>
        <div className="form-grid">
          <input
            type="email"
            required
            placeholder="Email"
            value={newUser.email}
            onChange={e => setNewUser({ ...newUser, email: e.target.value })}
          />
          <input
            placeholder="Name"
            value={newUser.name}
            onChange={e => setNewUser({ ...newUser, name: e.target.value })}
          />
          <input
            type="password"
            required
            minLength={10}
            maxLength={72}
            placeholder="Password (min 10 chars)"
            value={newUser.password}
            onChange={e => setNewUser({ ...newUser, password: e.target.value })}
          />
          <select value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value })}>
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div style={{ marginTop: 12 }}>
          <button type="submit" className="p btn-sm">Create user</button>
        </div>
      </form>

      <div className="card table-card">
        <div style={{ padding: '14px 16px' }}><b>Users & usage</b></div>
        <div className="table-wrap">
          <table className="lib-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                <th>Usage</th>
                <th>Reset password</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => {
                const us = usage.find(x => x.id === u.id)
                return (
                  <tr key={u.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{u.name || u.email}</div>
                      <div className="mute" style={{ fontSize: 12.5 }}>{u.email}</div>
                    </td>
                    <td>
                      <select
                        value={u.role}
                        onChange={e => patchUser(u.id, { role: e.target.value })}
                      >
                        <option value="member">member</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={() => patchUser(u.id, { is_active: !u.is_active })}
                      >
                        {u.is_active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="mute nowrap">
                      {us ? `${us.recordings} rec · ${us.hours}h` : '0 rec'}
                    </td>
                    <td>
                      <div className="row" style={{ justifyContent: 'flex-start', gap: 6 }}>
                        <input
                          type="password"
                          placeholder="New password"
                          value={resetPw[u.id] || ''}
                          onChange={e => setResetPw({ ...resetPw, [u.id]: e.target.value })}
                          style={{ width: 140, padding: '5px 8px', fontSize: 13 }}
                        />
                        <button
                          type="button"
                          className="btn-sm"
                          disabled={(resetPw[u.id] || '').length < 10}
                          onClick={async () => {
                            await patchUser(u.id, { password: resetPw[u.id] })
                            setResetPw({ ...resetPw, [u.id]: '' })
                          }}
                        >
                          <KeyRound size={13} /> Reset
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card table-card">
        <div style={{ padding: '14px 16px' }}><b>Audit logs (latest {logs.length})</b></div>
        <div className="table-wrap">
          <table className="lib-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>User</th>
                <th>Action</th>
                <th>Target</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map(l => (
                <tr key={l.id}>
                  <td className="mute nowrap">{new Date(l.created * 1000).toLocaleString()}</td>
                  <td className="mute">{l.user_email || '—'}</td>
                  <td><code>{l.action}</code></td>
                  <td className="mute">{l.target_type ? `${l.target_type}:${l.target_id}` : '—'}</td>
                  <td className="mute">{l.ip || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
