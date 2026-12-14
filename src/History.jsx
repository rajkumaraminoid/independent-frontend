import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Edit3, Mic, Search, Trash2, X } from 'lucide-react'
import { api } from './api'
import { EmptyState, ErrorState, LoadingState } from './components/States'
import { useConfirm } from './context/ConfirmContext'
import { useToast } from './context/ToastContext'

const fmtDur = s => {
  const sec = Math.round(s || 0)
  return `${String((sec / 60) | 0).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
}

export default function History() {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()

  const q = searchParams.get('q') || ''
  const [statusFilter, setStatusFilter] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [speakersFilter, setSpeakersFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sort, setSort] = useState('created')
  const [order, setOrder] = useState('desc')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState([])
  const [editingId, setEditingId] = useState('')
  const [titleDraft, setTitleDraft] = useState('')
  const pageSize = 15

  const load = () => {
    setErr('')
    const params = {
      q,
      status: statusFilter,
      tag: tagFilter,
      speakers: speakersFilter,
      date_from: dateFrom ? new Date(dateFrom + 'T00:00:00').getTime() / 1000 : '',
      date_to: dateTo ? new Date(dateTo + 'T23:59:59').getTime() / 1000 : '',
      sort,
      order,
      page,
      page_size: pageSize,
    }
    api
      .list(params)
      .then(res => {
        setData(res)
        setSelected([])
      })
      .catch(e => setErr(e.message))
  }

  useEffect(() => {
    load()
  }, [q, statusFilter, tagFilter, speakersFilter, dateFrom, dateTo, sort, order, page])

  function toggleSort(col) {
    if (sort === col) {
      setOrder(o => (o === 'asc' ? 'desc' : 'asc'))
    } else {
      setSort(col)
      setOrder(col === 'title' ? 'asc' : 'desc')
    }
    setPage(1)
  }

  async function handleDelete(item) {
    const ok = await confirm({
      title: 'Delete recording?',
      message: `"${item.title}" and its transcript and summary will be permanently deleted.`,
      confirmText: 'Delete',
      danger: true,
    })
    if (!ok) return
    try {
      await api.remove(item.id)
      toast.success('Recording deleted')
      load()
    } catch (e) {
      toast.error(e.message)
    }
  }

  async function saveTitle(id) {
    const clean = titleDraft.trim()
    if (!clean) return
    try {
      await api.renameRecording(id, clean)
      setEditingId('')
      toast.success('Title updated')
      load()
    } catch (e) {
      toast.error(e.message)
    }
  }

  async function handleBulkDelete() {
    if (!selected.length) return
    const ok = await confirm({
      title: `Delete ${selected.length} recording(s)?`,
      message: 'Selected recordings, audio files, transcripts, and summaries will be permanently deleted.',
      confirmText: `Delete ${selected.length}`,
      danger: true,
    })
    if (!ok) return
    try {
      const res = await api.bulkDelete(selected)
      toast.success(`Deleted ${res.deleted} recording(s)`)
      load()
    } catch (e) {
      toast.error(e.message)
    }
  }

  if (err && !data) return <ErrorState message={err} onRetry={load} />
  if (!data) return <LoadingState label="Loading your library…" />

  const items = data.items || []
  const total = data.total ?? items.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const allSelected = items.length > 0 && selected.length === items.length

  const SortIcon = ({ col }) =>
    sort === col ? (order === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : null

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Library</h2>
          <p className="mute" style={{ margin: 0 }}>
            {total} recording{total === 1 ? '' : 's'}
          </p>
        </div>
        {selected.length > 0 && (
          <button type="button" className="btn-danger btn-sm" onClick={handleBulkDelete}>
            <Trash2 size={14} /> Delete selected ({selected.length})
          </button>
        )}
      </div>

      <div className="card filter-bar">
        <div className="search-field" style={{ marginBottom: 0, flex: '1 1 220px' }}>
          <Search size={16} className="search-ic" />
          <input
            type="search"
            placeholder="Search title, preview, or tag…"
            value={q}
            onChange={e => {
              const val = e.target.value
              setPage(1)
              setSearchParams(val ? { q: val } : {}, { replace: true })
            }}
          />
        </div>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1) }} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="Done">Done</option>
          <option value="Processing">Processing</option>
          <option value="Failed">Failed</option>
          <option value="Saved">Saved</option>
        </select>
        <input
          placeholder="Tag"
          value={tagFilter}
          onChange={e => { setTagFilter(e.target.value); setPage(1) }}
          style={{ width: 110 }}
          aria-label="Filter by tag"
        />
        <select value={speakersFilter} onChange={e => { setSpeakersFilter(e.target.value); setPage(1) }} aria-label="Filter by speakers">
          <option value="">All speakers</option>
          {[2, 3, 4, 5, 6].map(n => (
            <option key={n} value={n}>{n} speakers</option>
          ))}
        </select>
        <input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1) }} aria-label="From date" />
        <input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(1) }} aria-label="To date" />
      </div>

      {!items.length ? (
        <EmptyState
          icon={Mic}
          title={q || statusFilter || tagFilter || speakersFilter || dateFrom || dateTo ? 'No matching recordings' : 'No recordings yet'}
          description={
            q || statusFilter || tagFilter || speakersFilter || dateFrom || dateTo
              ? 'Try adjusting or clearing your filters.'
              : 'Press Record to capture your first meeting.'
          }
          action={
            q || statusFilter || tagFilter || speakersFilter || dateFrom || dateTo ? (
              <button
                type="button"
                onClick={() => {
                  setSearchParams({})
                  setStatusFilter('')
                  setTagFilter('')
                  setSpeakersFilter('')
                  setDateFrom('')
                  setDateTo('')
                  setPage(1)
                }}
              >
                Clear filters
              </button>
            ) : (
              <button type="button" className="p" onClick={() => navigate('/')}>
                <Mic size={15} /> Start recording
              </button>
            )
          }
        />
      ) : (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="lib-table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={e => setSelected(e.target.checked ? items.map(x => x.id) : [])}
                      aria-label="Select all"
                    />
                  </th>
                  <th>
                    <button type="button" className="th-sort" onClick={() => toggleSort('title')}>
                      Meeting <SortIcon col="title" />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="th-sort" onClick={() => toggleSort('created')}>
                      Date <SortIcon col="created" />
                    </button>
                  </th>
                  <th>
                    <button type="button" className="th-sort" onClick={() => toggleSort('duration')}>
                      Duration <SortIcon col="duration" />
                    </button>
                  </th>
                  <th>Speakers</th>
                  <th>
                    <button type="button" className="th-sort" onClick={() => toggleSort('status')}>
                      Status <SortIcon col="status" />
                    </button>
                  </th>
                  <th style={{ width: 52 }} />
                </tr>
              </thead>
              <tbody>
                {items.map(x => (
                  <tr key={x.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.includes(x.id)}
                        onChange={e =>
                          setSelected(prev =>
                            e.target.checked ? [...prev, x.id] : prev.filter(id => id !== x.id)
                          )
                        }
                        aria-label={`Select ${x.title}`}
                      />
                    </td>
                    <td>
                      {editingId === x.id ? (
                        <div className="row" style={{ justifyContent: 'flex-start', gap: 6 }}>
                          <input
                            value={titleDraft}
                            onChange={e => setTitleDraft(e.target.value)}
                            maxLength={120}
                            style={{ padding: '4px 8px', fontSize: 13.5 }}
                          />
                          <button type="button" className="icon-btn" onClick={() => saveTitle(x.id)} title="Save title">
                            <Check size={14} />
                          </button>
                          <button type="button" className="icon-btn" onClick={() => setEditingId('')} title="Cancel">
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <div className="row" style={{ justifyContent: 'flex-start', gap: 6 }}>
                          <Link to={`/recordings/${x.id}`} className="lib-title">
                            {x.title}
                          </Link>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => { setEditingId(x.id); setTitleDraft(x.title) }}
                            title="Rename recording"
                          >
                            <Edit3 size={13} />
                          </button>
                        </div>
                      )}
                      {x.tags?.length > 0 && (
                        <div className="tag-row">
                          {x.tags.map((t, idx) => (
                            <span key={idx} className="tag-chip">{t}</span>
                          ))}
                        </div>
                      )}
                      {x.preview && <div className="mute lib-preview-sm">{x.preview}</div>}
                    </td>
                    <td className="mute nowrap">{new Date(x.created * 1000).toLocaleDateString()}</td>
                    <td className="mute nowrap">{fmtDur(x.duration)}</td>
                    <td className="mute nowrap">{x.speakerCount || x.num_speakers}</td>
                    <td>
                      <span className={`badge b-${x.status}`}>{x.status}</span>
                      {x.unsupportedCount > 0 && (
                        <span className="badge b-unsupported" title="Contains unverified numbers/dates">
                          {x.unsupportedCount} unsupported
                        </span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => handleDelete(x)}
                        title="Delete recording"
                        aria-label={`Delete ${x.title}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button type="button" className="btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft size={14} /> Prev
              </button>
              <span className="mute">Page {page} of {totalPages}</span>
              <button type="button" className="btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
