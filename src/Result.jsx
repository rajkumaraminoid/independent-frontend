import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  Edit3,
  GitMerge,
  GitFork,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { api } from './api'
import { ErrorState, LoadingState } from './components/States'
import { useConfirm } from './context/ConfirmContext'
import { useToast } from './context/ToastContext'

const COL = {
  keyPoints: 'c1',
  decisions: 'c2',
  actionItems: 'c3',
  datesAndNumbers: 'c4',
  openQuestions: 'c5',
}

const SECTION_LABELS = {
  keyPoints: 'Key points',
  decisions: 'Decisions',
  actionItems: 'Action items',
  datesAndNumbers: 'Dates and numbers',
  openQuestions: 'Open questions',
}

const fmtTime = s => `${String((s / 60) | 0).padStart(2, '0')}:${String((s % 60) | 0).padStart(2, '0')}`

function highlightText(text, query) {
  if (!query.trim()) return text
  const q = query.trim()
  const idx = text.toLowerCase().indexOf(q.toLowerCase())
  if (idx === -1) return text
  return (
    <>
      {text.slice(0, idx)}
      <mark className="hl">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  )
}

function SummarySection({
  sectionKey,
  title,
  items,
  isAction = false,
  onJumpToSource,
  onSaveSection,
  onRegenerate,
  regenBusy,
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  if (!items?.length && !editing) return null

  const startEdit = () => {
    const lines = (items || []).map(x => {
      if (typeof x === 'string') return x
      if (isAction) return x.owner ? `${x.task} | ${x.owner}` : x.task
      return x.text || ''
    })
    setDraft(lines.join('\n'))
    setEditing(true)
  }

  const saveEdit = async () => {
    const rawLines = draft.split('\n').map(l => l.trim()).filter(Boolean)
    const updated = rawLines.map((line, i) => {
      const prev = items?.[i]
      const prevSources = typeof prev === 'object' && prev ? prev.sources || [] : []
      if (isAction) {
        const [task, owner = ''] = line.split('|').map(s => s.trim())
        return { task, owner, sources: prevSources }
      }
      return { text: line, sources: prevSources }
    })
    await onSaveSection(sectionKey, updated)
    setEditing(false)
  }

  return (
    <div className={'card sec ' + (COL[sectionKey] || 'c0')}>
      <div className="sec-head">
        <b>{title}</b>
        <div className="sec-actions">
          {!editing && (
            <button type="button" className="icon-btn" onClick={startEdit} title="Edit section">
              <Edit3 size={14} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            disabled={regenBusy === sectionKey}
            onClick={() => onRegenerate(sectionKey)}
            title="Regenerate section"
          >
            <RefreshCw size={14} className={regenBusy === sectionKey ? 'spin-ic' : ''} />
          </button>
        </div>
      </div>

      {editing ? (
        <div>
          <textarea
            className="edit-area"
            rows={Math.max(3, (items?.length || 2) + 1)}
            value={draft}
            onChange={e => setDraft(e.target.value)}
            placeholder={isAction ? 'One action per line (Task | Owner)' : 'One point per line'}
          />
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" className="btn-sm" onClick={() => setEditing(false)}>
              <X size={14} /> Cancel
            </button>
            <button type="button" className="p btn-sm" onClick={saveEdit}>
              <Check size={14} /> Save
            </button>
          </div>
        </div>
      ) : (
        <ul>
          {items.map((x, i) => {
            const meta = isAction && typeof x === 'object' && x
              ? [x.owner, x.dueDate, x.priority].filter(Boolean).join(', ')
              : ''
            const text = typeof x === 'string' ? x : isAction ? x.task + (meta ? ` (${meta})` : '') : x.text
            const sources = typeof x === 'object' && x ? x.sources || [] : []
            const unsupported = typeof x === 'object' && x ? Boolean(x.unsupported) : false
            const tokens = typeof x === 'object' && x ? x.unsupportedTokens || [] : []
            return (
              <li key={i} className="sum-item">
                <span>{text}</span>
                {sources.map(sid => (
                  <button
                    key={sid}
                    type="button"
                    className="src-pill"
                    onClick={() => onJumpToSource(sid)}
                    title={`Jump to transcript ${sid}`}
                  >
                    {sid}
                  </button>
                ))}
                {unsupported && (
                  <span
                    className="badge b-unsupported"
                    title={`Not found in cited transcript lines: ${tokens.join(', ')}`}
                  >
                    <AlertTriangle size={11} /> unsupported
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default function Result({ defaultStyle = 'standard' }) {
  const { id } = useParams()
  const toast = useToast()
  const confirm = useConfirm()
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [aurl, setAurl] = useState('')
  const [curTime, setCurTime] = useState(0)
  const [citedId, setCitedId] = useState('')
  const [txQuery, setTxQuery] = useState('')
  const [editingSegId, setEditingSegId] = useState('')
  const [segDraft, setSegDraft] = useState('')
  const [editingMainSum, setEditingMainSum] = useState(false)
  const [mainSumDraft, setMainSumDraft] = useState('')
  const [regenBusy, setRegenBusy] = useState('')
  const [summaryStyle, setSummaryStyle] = useState(defaultStyle)

  const [mergeSrc, setMergeSrc] = useState('')
  const [mergeDst, setMergeDst] = useState('')
  const [splitIds, setSplitIds] = useState([])
  const [splitName, setSplitName] = useState('')

  const [speakerDrafts, setSpeakerDrafts] = useState({})
  const [consentChecked, setConsentChecked] = useState(false)
  const [saveProfiles, setSaveProfiles] = useState(false)
  const [confirmBusy, setConfirmBusy] = useState(false)

  const au = useRef()
  const segRefs = useRef({})

  const load = () => {
    setErr('')
    api.get(id).then(setD).catch(e => setErr(e.message))
  }

  useEffect(() => {
    setD(null)
    load()
  }, [id])

  useEffect(() => {
    if (d?.speakers) {
      setSpeakerDrafts(d.speakers)
    }
  }, [d?.speakers])

  useEffect(() => {
    let u
    api
      .audio(id)
      .then(b => {
        u = URL.createObjectURL(b)
        setAurl(u)
      })
      .catch(() => {})
    return () => u && URL.revokeObjectURL(u)
  }, [id])

  useEffect(() => {
    if (d?.status !== 'Processing') return
    const t = setInterval(load, 3000)
    return () => clearInterval(t)
  }, [d?.status])

  const run = () =>
    api
      .process(id)
      .then(() => {
        toast.info('Processing started')
        load()
      })
      .catch(e => {
        setErr(e.message)
        toast.error(e.message)
      })

  async function handleReprocess() {
    const ok = await confirm({
      title: 'Reprocess audio & regenerate?',
      message: 'Re-runs Sarvam diarization, ECAPA voice matching, and Gemini summary on the original audio. Confirmed speaker names are preserved if recognition is uncertain.',
      confirmText: 'Reprocess audio',
    })
    if (!ok) return
    try {
      await api.reprocess(id)
      toast.info('Reprocessing audio started')
      load()
    } catch (e) {
      toast.error(e.message)
    }
  }

  const jumpToSource = sid => {
    setCitedId(sid)
    const el = segRefs.current[sid]
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    const seg = d?.segments?.find(s => s.id === sid)
    if (seg && au.current) {
      au.current.currentTime = seg.start
    }
  }

  async function saveSection(sectionKey, value) {
    try {
      const updated = await api.updateSummary(id, { [sectionKey]: value })
      setD(updated)
      toast.success('Summary updated')
    } catch (e) {
      toast.error(e.message)
    }
  }

  async function handleRegenerate(sectionKey) {
    setRegenBusy(sectionKey || 'all')
    try {
      const updated = await api.regenerateSummary(id, sectionKey, summaryStyle)
      setD(updated)
      toast.success(sectionKey ? 'Section regenerated' : 'Summary regenerated')
    } catch (e) {
      toast.error(e.message)
    } finally {
      setRegenBusy('')
    }
  }

  async function handleExport(format) {
    try {
      const blob = await api.exportBlob(id, format)
      const u = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = u
      a.download = `${(d?.title || 'meeting').replace(/[^a-z0-9_-]+/gi, '_')}.${format}`
      a.click()
      URL.revokeObjectURL(u)
    } catch (e) {
      toast.error(e.message)
    }
  }

  async function handleCopy() {
    if (!d?.summary) return
    const s = d.summary
    const lines = [d.title, '', s.summary || '']
    for (const [k, label] of Object.entries(SECTION_LABELS)) {
      const arr = s[k] || []
      if (arr.length) {
        lines.push('', label.toUpperCase())
        arr.forEach(x => lines.push(`- ${typeof x === 'string' ? x : x.task || x.text || ''}`))
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      toast.success('Copied summary to clipboard')
    } catch {
      toast.error('Clipboard permission denied')
    }
  }

  async function saveSegEdit(segId) {
    try {
      const updated = await api.editSegments(id, [{ id: segId, text: segDraft }])
      setD(updated)
      setEditingSegId('')
      toast.success('Transcript updated')
    } catch (e) {
      toast.error(e.message)
    }
  }

  async function handleMerge() {
    if (!mergeSrc || !mergeDst || mergeSrc === mergeDst) return
    try {
      const updated = await api.mergeSpeakers(id, mergeSrc, mergeDst)
      setD(updated)
      setMergeSrc('')
      setMergeDst('')
      toast.success('Speakers merged')
    } catch (e) {
      toast.error(e.message)
    }
  }

  async function handleSplit() {
    if (!splitIds.length) return
    try {
      const updated = await api.splitSpeakers(id, splitIds, splitName.trim())
      setD(updated)
      setSplitIds([])
      setSplitName('')
      toast.success('Segments split into new speaker')
    } catch (e) {
      toast.error(e.message)
    }
  }

  async function handleConfirmSpeakers() {
    setConfirmBusy(true)
    try {
      const updated = await api.confirmSpeakers(id, {
        speakers: speakerDrafts,
        consent: consentChecked,
        save_profiles: consentChecked && saveProfiles,
        regenerate_summary: true,
      })
      setD(updated)
      toast.success(
        consentChecked && saveProfiles
          ? 'Speakers confirmed, voice profiles saved, and summary updated'
          : 'Speakers confirmed and summary updated'
      )
    } catch (e) {
      toast.error(e.message)
    } finally {
      setConfirmBusy(false)
    }
  }

  if (err && !d) return <ErrorState message={err} onRetry={load} />
  if (!d) return <LoadingState label="Loading meeting…" />

  const sp = [...new Set(d.segments.map(s => s.speaker))]
  const name = s => d.speakers[s] || s
  const S = d.summary
  const filteredSegments = txQuery.trim()
    ? d.segments.filter(
        s =>
          s.text.toLowerCase().includes(txQuery.toLowerCase()) ||
          name(s.speaker).toLowerCase().includes(txQuery.toLowerCase())
      )
    : d.segments

  return (
    <>
      <div style={{ marginBottom: 10 }}>
        <Link to="/library" className="back-link">
          <ArrowLeft size={15} /> Back to Library
        </Link>
      </div>

      <div className="detail-head">
        <div>
          <h2>
            {d.title} <span className={'badge b-' + d.status}>{d.status}</span>
          </h2>
          {d.tags?.length > 0 && (
            <div className="tag-row" style={{ marginTop: 4 }}>
              {d.tags.map((t, i) => (
                <span key={i} className="tag-chip">{t}</span>
              ))}
            </div>
          )}
        </div>
        {d.segments.length > 0 && (
          <div className="row" style={{ gap: 6 }}>
            <select
              value={summaryStyle}
              onChange={e => {
                const st = e.target.value
                setSummaryStyle(st)
                api.updatePreferences({ summary_style: st }).catch(() => {})
              }}
              aria-label="Summary style"
              style={{ padding: '6px 10px', fontSize: 13 }}
            >
              <option value="short">Short</option>
              <option value="standard">Standard</option>
              <option value="detailed">Detailed</option>
            </select>
            <button
              type="button"
              className="btn-sm"
              disabled={regenBusy === 'all'}
              onClick={() => handleRegenerate(null)}
            >
              <Sparkles size={14} /> {regenBusy === 'all' ? 'Regenerating…' : 'Regenerate summary'}
            </button>
            <button
              type="button"
              className="btn-sm"
              disabled={d.status === 'Processing'}
              onClick={handleReprocess}
              title="Re-run Sarvam diarization, ECAPA matching, and Gemini summary"
            >
              <RefreshCw size={14} /> Reprocess audio
            </button>
            {S && (
              <>
                <button type="button" className="btn-sm" onClick={handleCopy} title="Copy summary">
                  <Copy size={14} /> Copy
                </button>
                <button type="button" className="btn-sm" onClick={() => handleExport('txt')}>
                  <Download size={14} /> TXT
                </button>
                <button type="button" className="btn-sm" onClick={() => handleExport('docx')}>
                  <Download size={14} /> DOCX
                </button>
                <button type="button" className="btn-sm" onClick={() => handleExport('pdf')}>
                  <Download size={14} /> PDF
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <audio
        ref={au}
        controls
        src={aurl}
        onTimeUpdate={e => setCurTime(e.currentTarget.currentTime)}
      />

      {d.status === 'Processing' && (
        <div className="card proc">
          <div className="spin" />
          <span>Transcribing and summarising… this can take a few minutes.</span>
        </div>
      )}

      {(d.status === 'Failed' || d.status === 'Saved') && (
        <div className="card">
          {d.error && <p className="err">{d.error}</p>}
          <button type="button" className="p" onClick={run}>
            <RefreshCw size={15} /> {d.status === 'Failed' ? 'Retry (keeps transcript)' : 'Summarise'}
          </button>
        </div>
      )}

      {err && <p className="err">{err}</p>}

      {S && (
        <>
          <div className="card hero-sum">
            <div className="sec-head">
              <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
                <b>Summary</b>
                <span className="draft-pill">AI draft, verify before use</span>
              </div>
              <div className="sec-actions">
                {!editingMainSum && (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => {
                      setMainSumDraft(S.summary || '')
                      setEditingMainSum(true)
                    }}
                    title="Edit summary"
                  >
                    <Edit3 size={14} />
                  </button>
                )}
                <button
                  type="button"
                  className="icon-btn"
                  disabled={regenBusy === 'summary'}
                  onClick={() => handleRegenerate('summary')}
                  title="Regenerate summary"
                >
                  <RefreshCw size={14} className={regenBusy === 'summary' ? 'spin-ic' : ''} />
                </button>
              </div>
            </div>

            {editingMainSum ? (
              <div style={{ marginTop: 8 }}>
                <textarea
                  className="edit-area"
                  rows={4}
                  value={mainSumDraft}
                  onChange={e => setMainSumDraft(e.target.value)}
                />
                <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
                  <button type="button" className="btn-sm" onClick={() => setEditingMainSum(false)}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="p btn-sm"
                    onClick={async () => {
                      await saveSection('summary', mainSumDraft)
                      setEditingMainSum(false)
                    }}
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <p>{S.summary}</p>
            )}

            <p className="mute" style={{ marginBottom: 0, fontSize: 13 }}>
              {d.speakerCount} speaker(s) detected; speaker separation is approximate.
            </p>
          </div>

          {Object.entries(SECTION_LABELS).map(([key, title]) => (
            <SummarySection
              key={key}
              sectionKey={key}
              title={title}
              items={S[key]}
              isAction={key === 'actionItems'}
              onJumpToSource={jumpToSource}
              onSaveSection={saveSection}
              onRegenerate={handleRegenerate}
              regenBusy={regenBusy}
            />
          ))}

          {S.speakerSummaries?.map((x, i) => (
            <div key={i} className="card sec c0">
              <div className="sec-head">
                <b>{name(x.speaker)}</b>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={regenBusy === 'speakerSummaries'}
                  onClick={() => handleRegenerate('speakerSummaries')}
                  title="Regenerate speaker summaries"
                >
                  <RefreshCw size={14} className={regenBusy === 'speakerSummaries' ? 'spin-ic' : ''} />
                </button>
              </div>
              <ul>
                {(x.points || []).map((p, idx) => {
                  const text = typeof p === 'string' ? p : p.text
                  const sources = typeof p === 'object' && p ? p.sources || [] : []
                  const unsupported = typeof p === 'object' && p ? Boolean(p.unsupported) : false
                  return (
                    <li key={idx} className="sum-item">
                      <span>{text}</span>
                      {sources.map(sid => (
                        <button
                          key={sid}
                          type="button"
                          className="src-pill"
                          onClick={() => jumpToSource(sid)}
                        >
                          {sid}
                        </button>
                      ))}
                      {unsupported && (
                        <span className="badge b-unsupported">
                          <AlertTriangle size={11} /> unsupported
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </>
      )}

      {!!sp.length && (
        <div className="card">
          <b>Participant summary</b>
          <div className="kpi-grid" style={{ marginTop: 10, marginBottom: 10 }}>
            <div className="kpi-card" style={{ padding: '10px 12px' }}>
              <div className="kpi-label">Detected speakers</div>
              <div className="kpi-val" style={{ fontSize: 20 }}>{sp.length}</div>
            </div>
            <div className="kpi-card" style={{ padding: '10px 12px' }}>
              <div className="kpi-label">Recognized</div>
              <div className="kpi-val" style={{ fontSize: 20 }}>
                {sp.filter(s => !name(s).startsWith('Unknown Speaker') && name(s) !== s).length}
              </div>
            </div>
            <div className="kpi-card" style={{ padding: '10px 12px' }}>
              <div className="kpi-label">Unknown</div>
              <div className="kpi-val" style={{ fontSize: 20 }}>
                {sp.filter(s => name(s).startsWith('Unknown Speaker') || name(s) === s).length}
              </div>
            </div>
            <div className="kpi-card" style={{ padding: '10px 12px' }}>
              <div className="kpi-label">Needs review</div>
              <div className="kpi-val" style={{ fontSize: 20 }}>
                {(d.diarizationCheck?.segment_hints || []).length}
              </div>
            </div>
          </div>
          <div className="tag-row">
            {sp.map(s => {
              const count = d.segments.filter(seg => seg.speaker === s).length
              return (
                <span key={s} className="tag-chip">
                  {name(s)}: {count} segment{count === 1 ? '' : 's'}
                </span>
              )
            })}
          </div>
        </div>
      )}

      {!!sp.length && (
        <div className="card">
          <div className="sec-head" style={{ marginBottom: 8 }}>
            <b>Speaker confirmation & voice profiles</b>
          </div>
          {d.diarizationCheck?.has_disagreement && (
            <div className="notice-banner" style={{ padding: '10px 12px', borderRadius: 10, marginBottom: 10 }}>
              <AlertTriangle size={16} />
              <div style={{ fontSize: 13 }}>
                <b>Diarization check:</b> Sarvam detected {d.diarizationCheck.sarvam_speaker_count} speaker(s);
                voice clustering estimates {d.diarizationCheck.estimated_speaker_count}.
                {Object.keys(d.diarizationCheck.mixed_speakers || {}).length > 0 && (
                  <div>
                    Possible merged voices in:{' '}
                    {Object.keys(d.diarizationCheck.mixed_speakers).join(', ')} (use Split below to separate).
                  </div>
                )}
                {(d.diarizationCheck.split_candidates || []).length > 0 && (
                  <div>
                    Possible split speaker:{' '}
                    {d.diarizationCheck.split_candidates.map(c => `${c.a} & ${c.b}`).join(', ')} (use Merge below if same person).
                  </div>
                )}
                {(d.diarizationCheck.segment_hints || []).length > 0 && (
                  <div>
                    Segment hints:{' '}
                    {d.diarizationCheck.segment_hints
                      .map(h => `${h.segment_id} (${h.suggested_name}, ${Math.round(h.score * 100)}%)`)
                      .join(', ')}
                  </div>
                )}
              </div>
            </div>
          )}
          {sp.map(s => {
            const match = (d.speakerMatches || []).find(m => m.key === s)
            return (
              <div key={s} className="row" style={{ justifyContent: 'flex-start', margin: '8px 0' }}>
                <span className="mute" style={{ minWidth: 90 }}>{s}</span>
                <input
                  value={speakerDrafts[s] ?? d.speakers[s] ?? ''}
                  placeholder="Unknown Speaker"
                  onChange={e => setSpeakerDrafts(prev => ({ ...prev, [s]: e.target.value }))}
                />
                {match && match.confidence !== null && match.confidence !== undefined && (
                  <span className={`badge ${match.matched_profile_id ? 'b-Done' : ''}`}>
                    {match.matched_profile_id
                      ? `Matched (${Math.round(match.confidence * 100)}%)`
                      : `Unmatched (${Math.round(match.confidence * 100)}%)`}
                  </span>
                )}
                {match?.confirmed && <span className="badge b-Done">Confirmed</span>}
              </div>
            )
          })}

          <div className="speaker-tools">
            <label className="row" style={{ justifyContent: 'flex-start', marginBottom: 6 }}>
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={e => {
                  setConsentChecked(e.target.checked)
                  if (!e.target.checked) setSaveProfiles(false)
                }}
              />
              <span style={{ fontSize: 13.5 }}>
                I confirm participants consented to saving their voiceprint for future recognition.
              </span>
            </label>
            <label className="row" style={{ justifyContent: 'flex-start', marginBottom: 10 }}>
              <input
                type="checkbox"
                disabled={!consentChecked}
                checked={saveProfiles}
                onChange={e => setSaveProfiles(e.target.checked)}
              />
              <span className={!consentChecked ? 'mute' : ''} style={{ fontSize: 13.5 }}>
                Save confirmed speaker voiceprints to my Voice Profiles
              </span>
            </label>
            <button type="button" className="p btn-sm" disabled={confirmBusy} onClick={handleConfirmSpeakers}>
              {confirmBusy ? 'Confirming & updating summary…' : 'Confirm speakers & update summary'}
            </button>
          </div>

          {sp.length >= 2 && (
            <div className="speaker-tools">
              <div className="row" style={{ justifyContent: 'flex-start' }}>
                <GitMerge size={15} className="mute" />
                <select value={mergeSrc} onChange={e => setMergeSrc(e.target.value)} aria-label="Merge from speaker">
                  <option value="">Merge from…</option>
                  {sp.map(s => (
                    <option key={s} value={s}>{name(s)}</option>
                  ))}
                </select>
                <span className="mute">into</span>
                <select value={mergeDst} onChange={e => setMergeDst(e.target.value)} aria-label="Merge into speaker">
                  <option value="">Target speaker…</option>
                  {sp.filter(s => s !== mergeSrc).map(s => (
                    <option key={s} value={s}>{name(s)}</option>
                  ))}
                </select>
                <button type="button" className="btn-sm" disabled={!mergeSrc || !mergeDst} onClick={handleMerge}>
                  Merge
                </button>
              </div>
            </div>
          )}

          {splitIds.length > 0 && (
            <div className="speaker-tools">
              <div className="row" style={{ justifyContent: 'flex-start' }}>
                <GitFork size={15} className="mute" />
                <span>{splitIds.length} line(s) selected</span>
                <input
                  placeholder="New speaker label (optional)"
                  value={splitName}
                  onChange={e => setSplitName(e.target.value)}
                />
                <button type="button" className="p btn-sm" onClick={handleSplit}>
                  Split to new speaker
                </button>
                <button type="button" className="btn-sm" onClick={() => setSplitIds([])}>
                  Clear
                </button>
              </div>
            </div>
          )}

          <p className="mute" style={{ marginBottom: 0, fontSize: 13 }}>
            Names apply to the transcript. Regenerate the summary to use them in it.
          </p>
        </div>
      )}

      {!!d.segments.length && (
        <div className="card">
          <div className="sec-head" style={{ marginBottom: 10 }}>
            <b>Transcript ({filteredSegments.length}/{d.segments.length})</b>
            <div className="search-field" style={{ marginBottom: 0, width: 240 }}>
              <Search size={14} className="search-ic" />
              <input
                type="search"
                placeholder="Search transcript…"
                value={txQuery}
                onChange={e => setTxQuery(e.target.value)}
                style={{ height: 34, fontSize: 13 }}
              />
            </div>
          </div>

          {filteredSegments.map(s => {
            const isPlaying = curTime >= s.start && curTime <= s.end && s.end > 0
            const isCited = citedId === s.id
            const isEditing = editingSegId === s.id
            return (
              <div
                key={s.id}
                ref={el => { segRefs.current[s.id] = el }}
                className={`line sp${sp.indexOf(s.speaker) % 6} ${isPlaying ? 'line-active' : ''} ${isCited ? 'line-cited' : ''}`}
                onClick={() => {
                  if (!isEditing && au.current) {
                    au.current.currentTime = s.start
                    au.current.play()
                  }
                }}
              >
                <div className="line-head">
                  <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={splitIds.includes(s.id)}
                      onClick={e => e.stopPropagation()}
                      onChange={e =>
                        setSplitIds(prev =>
                          e.target.checked ? [...prev, s.id] : prev.filter(x => x !== s.id)
                        )
                      }
                      title="Select for speaker split"
                    />
                    <span className="mute" style={{ fontSize: 13 }}>
                      [{s.id}] {fmtTime(s.start)}–{fmtTime(s.end)} · {name(s.speaker)}
                    </span>
                  </div>
                  {!isEditing && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={e => {
                        e.stopPropagation()
                        setEditingSegId(s.id)
                        setSegDraft(s.text)
                      }}
                      title="Edit line"
                    >
                      <Edit3 size={13} />
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div onClick={e => e.stopPropagation()} style={{ marginTop: 6 }}>
                    <textarea
                      className="edit-area"
                      rows={2}
                      value={segDraft}
                      onChange={e => setSegDraft(e.target.value)}
                    />
                    <div className="row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
                      <button type="button" className="btn-sm" onClick={() => setEditingSegId('')}>
                        Cancel
                      </button>
                      <button type="button" className="p btn-sm" onClick={() => saveSegEdit(s.id)}>
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>{highlightText(s.text, txQuery)}</div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
