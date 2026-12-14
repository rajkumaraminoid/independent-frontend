import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Info, Mic, Pause, Play, RotateCcw, Square, Trash2, Upload } from 'lucide-react'
import { api } from './api'
import { useConfirm } from './context/ConfirmContext'
import { useToast } from './context/ToastContext'
import { clearRecoveryDraft, loadRecoveryDraft, saveRecoveryDraft } from './utils/recoveryDb'

const fmt = s => `${String((s / 60) | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

const LANG_OPTIONS = [
  { value: 'auto', label: 'Auto (Tamil / Tanglish / English)' },
  { value: 'tanglish', label: 'Tanglish (Code-mix)' },
  { value: 'ta', label: 'Tamil' },
  { value: 'en', label: 'English' },
]

export default function Recorder() {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()

  const [st, setSt] = useState('idle')
  const [secs, setSecs] = useState(0)
  const [blob, setBlob] = useState(null)
  const [err, setErr] = useState('')
  const [title, setTitle] = useState('')
  const [tagsText, setTagsText] = useState('')
  const [langHint, setLangHint] = useState('auto')
  const [lvl, setLvl] = useState(0)
  const [busy, setBusy] = useState(false)
  const [bars, setBars] = useState([])
  const [url, setUrl] = useState('')

  const [mics, setMics] = useState([])
  const [micId, setMicId] = useState('')
  const [recovery, setRecovery] = useState(null)
  const [orgNotice, setOrgNotice] = useState(null)

  const rec = useRef()
  const tick = useRef()
  const ctx = useRef()
  const ms = useRef(0)
  const partsRef = useRef([])
  const fileInputRef = useRef()

  const stopAll = () => {
    clearInterval(tick.current)
    ctx.current?.close()
    rec.current?.stream.getTracks().forEach(t => t.stop())
  }

  useEffect(() => stopAll, [])

  useEffect(() => {
    api.orgSettings().then(setOrgNotice).catch(() => {})
    loadRecoveryDraft().then(d => {
      if (d && d.chunks?.length) setRecovery(d)
    })

    const refreshMics = async () => {
      try {
        const list = await navigator.mediaDevices.enumerateDevices()
        const inputs = list.filter(d => d.kind === 'audioinput')
        setMics(inputs)
        if (!micId && inputs.length) setMicId(inputs[0].deviceId)
      } catch {
        // ignore if mediaDevices unavailable
      }
    }
    refreshMics()
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshMics)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', refreshMics)
  }, [])

  useEffect(() => {
    const w = e => {
      if (st === 'recording' || st === 'paused' || blob) e.preventDefault()
    }
    window.addEventListener('beforeunload', w)
    return () => window.removeEventListener('beforeunload', w)
  }, [st, blob])

  useEffect(() => {
    if (!blob) return setUrl('')
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])

  async function start() {
    setErr('')
    ms.current = 0
    setSecs(0)
    setBars([])
    setLvl(0)
    partsRef.current = []
    try {
      const audioConstraint = micId ? { deviceId: { exact: micId } } : true
      const s = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint })
      // Refresh device labels after permission is granted
      navigator.mediaDevices.enumerateDevices().then(list => {
        setMics(list.filter(d => d.kind === 'audioinput'))
      }).catch(() => {})

      const r = new MediaRecorder(s)
      rec.current = r
      r.ondataavailable = e => {
        if (e.data && e.data.size) {
          partsRef.current.push(e.data)
          saveRecoveryDraft({
            chunks: partsRef.current,
            mimeType: r.mimeType || 'audio/webm',
            secs: (ms.current / 1000) | 0,
            title,
            tagsText,
            langHint,
            savedAt: Date.now(),
          })
        }
      }
      r.onstop = () => {
        setBlob(new Blob(partsRef.current, { type: r.mimeType || 'audio/webm' }))
        setSt('review')
        setLvl(0)
        stopAll()
      }

      const a = new AudioContext()
      const an = a.createAnalyser()
      ctx.current = a
      a.createMediaStreamSource(s).connect(an)
      tick.current = setInterval(() => {
        const d = new Uint8Array(an.frequencyBinCount)
        an.getByteFrequencyData(d)
        if (r.state === 'recording') {
          ms.current += 200
          setSecs((ms.current / 1000) | 0)
          const v = Math.max(...d) / 2.55
          setLvl(v)
          setBars(p => [...p.slice(-47), v])
        } else {
          setLvl(0)
        }
      }, 200)

      r.start(3000)
      setSt('recording')
    } catch (e) {
      setErr(
        e.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Nothing was recorded.'
          : e.name === 'NotFoundError'
            ? 'No microphone found.'
            : 'Could not start recording: ' + e.name
      )
    }
  }

  function recoverDraft() {
    if (!recovery) return
    const b = new Blob(recovery.chunks, { type: recovery.mimeType || 'audio/webm' })
    setBlob(b)
    setSecs(recovery.secs || 0)
    setTitle(recovery.title || '')
    setTagsText(recovery.tagsText || '')
    setLangHint(recovery.langHint || 'auto')
    setSt('review')
    setRecovery(null)
    toast.info('Recovered unsaved recording')
  }

  async function discardRecovery() {
    await clearRecoveryDraft()
    setRecovery(null)
  }

  function handleFilePick(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setErr('')
    const tempUrl = URL.createObjectURL(file)
    const audioEl = new Audio(tempUrl)
    audioEl.onloadedmetadata = () => {
      const dur = Number.isFinite(audioEl.duration) ? Math.round(audioEl.duration) : 0
      setSecs(dur)
      URL.revokeObjectURL(tempUrl)
    }
    audioEl.onerror = () => URL.revokeObjectURL(tempUrl)
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 120))
    }
    setBlob(file)
    setSt('review')
    e.target.value = ''
  }

  async function save() {
    setBusy(true)
    setErr('')
    const tags = tagsText
      .split(',')
      .map(x => x.trim())
      .filter(Boolean)
    try {
      const { id } = await api.upload(blob, secs, undefined, {
        title: title.trim(),
        tags,
        languageHint: langHint,
      })
      await clearRecoveryDraft()
      try {
        await api.process(id)
      } catch {}
      toast.success('Recording saved. Processing started.')
      navigate(`/recordings/${id}`)
    } catch (e) {
      setErr(e.message + ' Your recording is still here; try again.')
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function discard() {
    const ok = await confirm({
      title: 'Discard recording?',
      message: 'This audio has not been saved yet and will be permanently lost.',
      confirmText: 'Discard',
      danger: true,
    })
    if (ok) {
      await clearRecoveryDraft()
      setBlob(null)
      setSt('idle')
      setSecs(0)
      toast.info('Recording discarded')
    }
  }

  return (
    <>
      {orgNotice?.recording_notice_enabled && (
        <div className="card notice-banner" role="status">
          <Info size={18} />
          <span>{orgNotice.recording_notice_text}</span>
        </div>
      )}

      {recovery && st === 'idle' && (
        <div className="card recovery-banner">
          <div>
            <b>Unsaved recording found</b>
            <p className="mute" style={{ margin: '2px 0 0', fontSize: 13 }}>
              Captured {fmt(recovery.secs || 0)} before the page closed. Recover it or discard?
            </p>
          </div>
          <div className="row">
            <button type="button" className="p btn-sm" onClick={recoverDraft}>
              <RotateCcw size={14} /> Recover
            </button>
            <button type="button" className="btn-sm" onClick={discardRecovery}>
              Discard
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <h2>New recording</h2>
        <p className="mute">Record live or upload an existing audio file.</p>

        <div className="form-grid">
          <label className="field">
            <span>Meeting title</span>
            <input
              placeholder="e.g. Weekly product sync"
              maxLength={120}
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Tags (comma-separated)</span>
            <input
              placeholder="e.g. product, sprint, review"
              value={tagsText}
              onChange={e => setTagsText(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Language hint</span>
            <select value={langHint} onChange={e => setLangHint(e.target.value)} disabled={st === 'recording' || st === 'paused'}>
              {LANG_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
        </div>

        {st === 'idle' && mics.length > 0 && (
          <label className="field" style={{ marginTop: 10 }}>
            <span>Microphone</span>
            <select value={micId} onChange={e => setMicId(e.target.value)}>
              {mics.map((m, idx) => (
                <option key={m.deviceId || idx} value={m.deviceId}>
                  {m.label || `Microphone ${idx + 1}`}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="time">{fmt(secs)}</div>

        {(st === 'recording' || st === 'paused') && (
          <>
            <div className="meter-wrap" aria-label="Input level">
              <div className="meter-fill" style={{ width: `${Math.min(100, Math.round(lvl))}%` }} />
            </div>
            <div className="wave">
              {bars.map((b, i) => (
                <i key={i} style={{ height: 4 + b * 0.6 }} />
              ))}
            </div>
            <p className="pill" data-live={st === 'recording'}>
              {st === 'recording' ? 'Recording' : 'Paused'}
            </p>
          </>
        )}

        {st === 'idle' && (
          <div className="idle-actions">
            <button type="button" className="rec" onClick={start}>
              <Mic size={36} />
              <span>Record</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.webm,.m4a,.mp3,.wav,.ogg"
              hidden
              onChange={handleFilePick}
            />
            <button type="button" onClick={() => fileInputRef.current?.click()}>
              <Upload size={16} /> Upload existing audio file
            </button>
          </div>
        )}

        {(st === 'recording' || st === 'paused') && (
          <div className="row">
            <button
              type="button"
              onClick={() => {
                if (st === 'recording') {
                  rec.current.pause()
                  setSt('paused')
                } else {
                  rec.current.resume()
                  setSt('recording')
                }
              }}
            >
              {st === 'recording' ? <><Pause size={15} /> Pause</> : <><Play size={15} /> Resume</>}
            </button>
            <button type="button" className="p" onClick={() => rec.current.stop()}>
              <Square size={15} /> Stop
            </button>
          </div>
        )}

        {st === 'review' && blob && (
          <>
            <audio controls src={url} />
            <div className="row" style={{ marginTop: 12 }}>
              <button type="button" className="p" disabled={busy} onClick={save}>
                {busy ? 'Saving…' : 'Save and summarise'}
              </button>
              <button type="button" disabled={busy} onClick={discard}>
                <Trash2 size={15} /> Discard
              </button>
            </div>
          </>
        )}

        {err && <p className="err" role="alert">{err}</p>}
        <p className="mute" style={{ marginBottom: 0, marginTop: 14, fontSize: 13 }}>
          Audio stays in this browser until you save. Saving stores it on the MeetNote server, and summarising sends it to the speech and AI services you configured.
        </p>
      </div>
    </>
  )
}
