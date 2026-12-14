import { Component } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { ConfirmProvider } from './context/ConfirmContext'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import './style.css'

class Boundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <main className="main-content" style={{ paddingTop: 64 }}>
          <div className="card state-empty">
            <h3>Something went wrong</h3>
            <p className="err">{String(this.state.error.message || this.state.error)}</p>
            <div className="row" style={{ marginTop: 14 }}>
              <button type="button" className="p" onClick={() => { window.location.href = '/' }}>
                Back to start
              </button>
              <button type="button" onClick={() => window.location.reload()}>
                Reload page
              </button>
            </div>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <Boundary>
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  </Boundary>
)
