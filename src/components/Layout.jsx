import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, CheckSquare, LayoutDashboard, Library, LogOut, Menu, Mic, Moon, Search, Settings, Shield, Sun, X } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

export default function Layout({ user, onLogout, children }) {
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [navOpen, setNavOpen] = useState(false)
  const [search, setSearch] = useState('')

  useEffect(() => {
    setNavOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (location.pathname === '/search') {
      const q = new URLSearchParams(location.search).get('q') || ''
      setSearch(q)
    }
  }, [location.pathname, location.search])

  function handleSearchSubmit(e) {
    e.preventDefault()
    const q = search.trim()
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
  }

  return (
    <div className="shell">
      {navOpen && <div className="drawer-backdrop" onClick={() => setNavOpen(false)} />}
      <aside className={`sidebar ${navOpen ? 'open' : ''}`}>
        <div className="sidebar-head">
          <div className="brand">
            <span className="logo"><Mic size={18} /></span>
            <span>MeetNote</span>
          </div>
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setNavOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nav-list" aria-label="Primary">
          <NavLink to="/dashboard" className={({ isActive }) => `nav-item ${isActive ? 'on' : ''}`}>
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'on' : ''}`}>
            <Mic size={18} />
            <span>Record</span>
          </NavLink>
          <NavLink
            to="/library"
            className={({ isActive }) =>
              `nav-item ${isActive || location.pathname.startsWith('/recordings/') ? 'on' : ''}`
            }
          >
            <Library size={18} />
            <span>Library</span>
          </NavLink>
          <NavLink to="/actions" className={({ isActive }) => `nav-item ${isActive ? 'on' : ''}`}>
            <CheckSquare size={18} />
            <span>Action items</span>
          </NavLink>
          <NavLink to="/analytics" className={({ isActive }) => `nav-item ${isActive ? 'on' : ''}`}>
            <BarChart3 size={18} />
            <span>Analytics</span>
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'on' : ''}`}>
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>
          {user.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => `nav-item ${isActive ? 'on' : ''}`}>
              <Shield size={18} />
              <span>Admin</span>
            </NavLink>
          )}
        </nav>

        <div className="sidebar-foot">
          <div className="user-card">
            <div className="user-meta">
              <div className="user-name">{user.name || user.email}</div>
              <span className="role-pill">{user.role}</span>
            </div>
            <button type="button" className="icon-btn" onClick={onLogout} title="Log out" aria-label="Log out">
              <LogOut size={16} />
            </button>
          </div>
          <p className="ai-note">Summaries are AI drafts. Verify against the transcript.</p>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setNavOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>

          <form className="topbar-search" onSubmit={handleSearchSubmit}>
            <Search size={16} className="search-ic" />
            <input
              type="search"
              placeholder="Search meetings…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              aria-label="Search meetings"
            />
          </form>

          <div className="topbar-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button type="button" className="p btn-sm" onClick={() => navigate('/')}>
              <Mic size={15} />
              <span>Record</span>
            </button>
          </div>
        </header>

        <main className="main-content">{children}</main>
      </div>
    </div>
  )
}
