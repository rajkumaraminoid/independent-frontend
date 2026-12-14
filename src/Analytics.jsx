import { useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from './api'
import { ErrorState, LoadingState } from './components/States'

export default function Analytics() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')

  const load = () => {
    setErr('')
    api.analytics().then(setD).catch(e => setErr(e.message))
  }

  useEffect(() => {
    load()
  }, [])

  if (err && !d) return <ErrorState message={err} onRetry={load} />
  if (!d) return <LoadingState label="Loading analytics…" />

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Analytics</h2>
          <p className="mute" style={{ margin: 0 }}>Usage, duration, speaker counts, and languages</p>
        </div>
      </div>

      <div className="card">
        <b>Usage over time (recordings)</b>
        {d.usageOverTime.length ? (
          <div style={{ width: '100%', height: 240, marginTop: 10 }}>
            <ResponsiveContainer>
              <AreaChart data={d.usageOverTime}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="var(--acc)" fill="var(--acc)" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mute" style={{ marginTop: 12 }}>No usage data yet.</p>
        )}
      </div>

      <div className="chart-grid">
        <div className="card">
          <b>Meeting duration</b>
          <div style={{ width: '100%', height: 220, marginTop: 10 }}>
            <ResponsiveContainer>
              <BarChart data={d.durationDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="var(--acc2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <b>Speaker counts</b>
          <div style={{ width: '100%', height: 220, marginTop: 10 }}>
            <ResponsiveContainer>
              <BarChart data={d.speakerCounts}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <b>Languages</b>
        <div style={{ width: '100%', height: 200, marginTop: 10 }}>
          <ResponsiveContainer>
            <BarChart data={d.languages}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  )
}
