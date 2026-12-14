import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckSquare, Clock, Mic, RefreshCw } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from './api'
import { EmptyState, ErrorState, LoadingState } from './components/States'
import { useToast } from './context/ToastContext'

const STATUS_COLORS = {
  Done: '#16a34a',
  Processing: '#d97706',
  Failed: '#dc2626',
  Saved: '#64708a',
}

export default function Dashboard() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const toast = useToast()

  const load = () => {
    setErr('')
    api.dashboard().then(setD).catch(e => setErr(e.message))
  }

  useEffect(() => {
    load()
  }, [])

  async function retryJob(rid) {
    try {
      await api.process(rid)
      toast.info('Retry started')
      load()
    } catch (e) {
      toast.error(e.message)
    }
  }

  if (err && !d) return <ErrorState message={err} onRetry={load} />
  if (!d) return <LoadingState label="Loading dashboard…" />

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Dashboard</h2>
          <p className="mute" style={{ margin: 0 }}>Overview of your meetings and tasks</p>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-label"><Mic size={15} /> Total meetings</div>
          <div className="kpi-val">{d.totals.recordings}</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-label"><Clock size={15} /> Recorded hours</div>
          <div className="kpi-val">{d.totals.hours}h</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-label"><CheckSquare size={15} /> Open action items</div>
          <div className="kpi-val">{d.totals.openActions}</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-label"><AlertCircle size={15} /> Failed jobs</div>
          <div className="kpi-val">{d.totals.failed}</div>
        </div>
      </div>

      <div className="chart-grid">
        <div className="card">
          <b>Recent activity (14 days)</b>
          {d.activity.length ? (
            <div style={{ width: '100%', height: 220, marginTop: 10 }}>
              <ResponsiveContainer>
                <BarChart data={d.activity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="recordings" fill="var(--acc)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mute" style={{ marginTop: 14 }}>No activity yet.</p>
          )}
        </div>

        <div className="card">
          <b>Processing status</b>
          {d.statusChart.length ? (
            <div style={{ width: '100%', height: 220, marginTop: 10 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={d.statusChart} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3}>
                    {d.statusChart.map(entry => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#8b5cf6'} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mute" style={{ marginTop: 14 }}>No recordings yet.</p>
          )}
        </div>
      </div>

      {d.failedJobs.length > 0 && (
        <div className="card">
          <b>Failed jobs</b>
          {d.failedJobs.map(j => (
            <div key={j.id} className="dash-row">
              <div>
                <Link to={`/recordings/${j.id}`} className="lib-title">{j.title}</Link>
                <div className="err" style={{ fontSize: 12.5 }}>{j.error}</div>
              </div>
              <button type="button" className="btn-sm p" onClick={() => retryJob(j.id)}>
                <RefreshCw size={13} /> Retry
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="chart-grid">
        <div className="card">
          <div className="sec-head">
            <b>Recent recordings</b>
            <Link to="/library" className="mute" style={{ fontSize: 13 }}>View all</Link>
          </div>
          {!d.recent.length ? (
            <EmptyState icon={Mic} title="No recordings yet" description="Record your first meeting to see it here." />
          ) : (
            d.recent.map(r => (
              <div key={r.id} className="dash-row">
                <div>
                  <Link to={`/recordings/${r.id}`} className="lib-title">{r.title}</Link>
                  <div className="mute" style={{ fontSize: 12.5 }}>{new Date(r.created * 1000).toLocaleString()}</div>
                </div>
                <span className={`badge b-${r.status}`}>{r.status}</span>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <div className="sec-head">
            <b>Open action items</b>
            <Link to="/actions" className="mute" style={{ fontSize: 13 }}>View board</Link>
          </div>
          {!d.openActions.length ? (
            <p className="mute" style={{ marginTop: 12 }}>No open action items.</p>
          ) : (
            d.openActions.map(a => (
              <div key={a.id} className="dash-row">
                <div>
                  <div style={{ fontWeight: 500 }}>{a.task}</div>
                  <div className="mute" style={{ fontSize: 12.5 }}>
                    <Link to={`/recordings/${a.recording_id}`}>{a.recording_title}</Link>
                    {a.owner ? ` · ${a.owner}` : ''}
                  </div>
                </div>
                <span className={`badge prio-${a.priority}`}>{a.priority}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  )
}
