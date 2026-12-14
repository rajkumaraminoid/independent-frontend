import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { api, auth } from './api'
import Layout from './components/Layout'
import { LoadingState } from './components/States'
import ActionItems from './ActionItems'
import AdminPage from './AdminPage'
import Analytics from './Analytics'
import Dashboard from './Dashboard'
import History from './History'
import Login from './Login'
import Recorder from './Recorder'
import Result from './Result'
import SearchPage from './SearchPage'
import SettingsPage from './SettingsPage'

export default function App() {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(!auth.get())
  const navigate = useNavigate()

  useEffect(() => {
    if (auth.get()) {
      api
        .me()
        .then(setUser)
        .catch(() => auth.clear())
        .finally(() => setReady(true))
    }
  }, [])

  useEffect(() => {
    if (!user) return
    const timer = setInterval(() => {
      api.refresh().then(r => { if (r?.token) auth.set(r.token) }).catch(() => {})
    }, 30 * 60 * 1000)
    return () => clearInterval(timer)
  }, [user])

  if (!ready) {
    return (
      <main className="main-content" style={{ paddingTop: 48 }}>
        <LoadingState label="Checking session…" />
      </main>
    )
  }

  if (!user) {
    return (
      <Login
        onDone={u => {
          setUser(u)
          navigate('/', { replace: true })
        }}
      />
    )
  }

  return (
    <Layout
      user={user}
      onLogout={() => {
        api.logout().catch(() => {})
        auth.clear()
        setUser(null)
        navigate('/', { replace: true })
      }}
    >
      <Routes>
        <Route path="/" element={<Recorder />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/library" element={<History />} />
        <Route path="/actions" element={<ActionItems />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/settings" element={<SettingsPage user={user} onUserUpdate={setUser} />} />
        {user.role === 'admin' && <Route path="/admin" element={<AdminPage />} />}
        <Route path="/search" element={<SearchPage />} />
        <Route path="/history" element={<Navigate to="/library" replace />} />
        <Route path="/recordings/:id" element={<Result defaultStyle={user.summary_style || 'standard'} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
