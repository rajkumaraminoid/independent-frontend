import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckSquare, FileText, MessageSquare, Mic, Search } from 'lucide-react'
import { api } from './api'
import { EmptyState, ErrorState, LoadingState } from './components/States'

const fmtTime = s => `${String((s / 60) | 0).padStart(2, '0')}:${String((s % 60) | 0).padStart(2, '0')}`

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const q = searchParams.get('q') || ''
  const [res, setRes] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!q.trim()) {
      setRes(null)
      return
    }
    setBusy(true)
    setErr('')
    api
      .search(q.trim())
      .then(setRes)
      .catch(e => setErr(e.message))
      .finally(() => setBusy(false))
  }, [q])

  const totalHits =
    (res?.recordings?.length || 0) +
    (res?.transcripts?.length || 0) +
    (res?.summaries?.length || 0) +
    (res?.actionItems?.length || 0)

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Global search</h2>
          <p className="mute" style={{ margin: 0 }}>
            Search across titles, transcripts, summaries, and action items
          </p>
        </div>
      </div>

      <div className="search-field">
        <Search size={16} className="search-ic" />
        <input
          type="search"
          placeholder="Type a keyword, name, date, or task…"
          value={q}
          onChange={e => {
            const val = e.target.value
            setSearchParams(val ? { q: val } : {}, { replace: true })
          }}
        />
      </div>

      {!q.trim() && (
        <EmptyState
          icon={Search}
          title="Search your workspace"
          description="Enter a keyword above to search across all your meetings."
        />
      )}

      {busy && <LoadingState label="Searching…" />}
      {err && <ErrorState message={err} />}

      {!busy && !err && res && totalHits === 0 && (
        <EmptyState
          icon={Search}
          title="No matches found"
          description={`Nothing matched "${res.query}".`}
        />
      )}

      {!busy && !err && res && totalHits > 0 && (
        <>
          {res.recordings.length > 0 && (
            <div className="card">
              <b className="row" style={{ justifyContent: 'flex-start', marginBottom: 8 }}>
                <Mic size={16} /> Meetings ({res.recordings.length})
              </b>
              {res.recordings.map(r => (
                <div key={r.id} className="search-hit">
                  <Link to={`/recordings/${r.id}`} className="lib-title">{r.title}</Link>
                  <span className={`badge b-${r.status}`} style={{ marginLeft: 8 }}>{r.status}</span>
                </div>
              ))}
            </div>
          )}

          {res.summaries.length > 0 && (
            <div className="card">
              <b className="row" style={{ justifyContent: 'flex-start', marginBottom: 8 }}>
                <FileText size={16} /> Summaries ({res.summaries.length})
              </b>
              {res.summaries.map(s => (
                <div key={s.recording_id} className="search-hit">
                  <Link to={`/recordings/${s.recording_id}`} className="lib-title">{s.recording_title}</Link>
                  <p className="mute" style={{ margin: '4px 0 0', fontSize: 13.5 }}>{s.preview}</p>
                </div>
              ))}
            </div>
          )}

          {res.transcripts.length > 0 && (
            <div className="card">
              <b className="row" style={{ justifyContent: 'flex-start', marginBottom: 8 }}>
                <MessageSquare size={16} /> Transcript lines ({res.transcripts.length})
              </b>
              {res.transcripts.map((t, idx) => (
                <div key={idx} className="search-hit">
                  <Link to={`/recordings/${t.recording_id}`} className="lib-title">
                    {t.recording_title}
                  </Link>
                  <span className="mute" style={{ marginLeft: 8, fontSize: 12.5 }}>
                    [{t.segment_id} · {fmtTime(t.start)}] {t.speaker}
                  </span>
                  <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>{t.text}</p>
                </div>
              ))}
            </div>
          )}

          {res.actionItems.length > 0 && (
            <div className="card">
              <b className="row" style={{ justifyContent: 'flex-start', marginBottom: 8 }}>
                <CheckSquare size={16} /> Action items ({res.actionItems.length})
              </b>
              {res.actionItems.map(a => (
                <div key={a.id} className="search-hit">
                  <div style={{ fontWeight: 500 }}>{a.task}</div>
                  <div className="mute" style={{ fontSize: 12.5 }}>
                    <Link to={`/recordings/${a.recording_id}`}>{a.recording_title}</Link>
                    {a.owner ? ` · Owner: ${a.owner}` : ''} · {a.status}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}
