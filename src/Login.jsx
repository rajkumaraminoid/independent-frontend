import { useEffect, useState } from 'react'
import { Mic, Moon, Sun } from 'lucide-react'
import { api, auth } from './api'
import { useTheme } from './context/ThemeContext'

export default function Login({ onDone }) {
  const { theme, toggleTheme } = useTheme()
  const [st, setSt] = useState(null)
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ email: '', name: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api
      .status()
      .then(s => {
        setSt(s)
        if (s.needsSetup) setMode('register')
      })
      .catch(e => setErr(e.message))
  }, [])

  const set = k => e => setF({ ...f, [k]: e.target.value })

  async function go(e) {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const r = mode === 'login' ? await api.login(f.email, f.password) : await api.register(f)
      auth.set(r.token)
      onDone(r.user)
    } catch (x) {
      setErr(x.message)
    } finally {
      setBusy(false)
    }
  }

  const reg = mode === 'register'

  return (
    <div className="login">
      <button
        type="button"
        className="icon-btn login-theme-btn"
        onClick={toggleTheme}
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      <form className="card login-card" onSubmit={go}>
        <div className="brand login-brand">
          <span className="logo"><Mic size={18} /></span>
          <span>MeetNote</span>
        </div>
        <p className="mute">
          {st?.needsSetup
            ? 'Create the first account. It becomes the administrator.'
            : reg
              ? 'Create your account.'
              : 'Log in to your recordings.'}
        </p>
        <input
          type="email"
          required
          placeholder="Email"
          autoComplete="username"
          value={f.email}
          onChange={set('email')}
        />
        {reg && (
          <input
            placeholder="Name"
            value={f.name}
            onChange={set('name')}
          />
        )}
        <input
          type="password"
          required
          minLength={reg ? 10 : 1}
          maxLength={72}
          placeholder={reg ? 'Password (at least 10 characters)' : 'Password'}
          autoComplete={reg ? 'new-password' : 'current-password'}
          value={f.password}
          onChange={set('password')}
        />
        {err && <p className="err" role="alert">{err}</p>}
        <button className="p" disabled={busy || !st}>
          {busy ? 'Please wait…' : reg ? 'Create account' : 'Log in'}
        </button>
        {st && !st.needsSetup && st.signupOpen && (
          <button
            type="button"
            onClick={() => {
              setMode(reg ? 'login' : 'register')
              setErr('')
            }}
          >
            {reg ? 'I already have an account' : 'Create an account'}
          </button>
        )}
      </form>
    </div>
  )
}
