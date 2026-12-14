import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckSquare, Search, Trash2 } from 'lucide-react'
import { api } from './api'
import { EmptyState, ErrorState, LoadingState } from './components/States'
import { useConfirm } from './context/ConfirmContext'
import { useToast } from './context/ToastContext'

const STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
]

export default function ActionItems() {
  const [items, setItems] = useState(null)
  const [err, setErr] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [ownerFilter, setOwnerFilter] = useState('')
  const [q, setQ] = useState('')
  const toast = useToast()
  const confirm = useConfirm()

  const load = () => {
    setErr('')
    api
      .listActionItems({
        status: statusFilter,
        priority: priorityFilter,
        owner: ownerFilter,
        q,
      })
      .then(setItems)
      .catch(e => setErr(e.message))
  }

  useEffect(() => {
    load()
  }, [statusFilter, priorityFilter, ownerFilter, q])

  async function patchItem(id, patch) {
    try {
      const updated = await api.updateActionItem(id, patch)
      setItems(prev => prev.map(x => (x.id === id ? updated : x)))
      toast.success('Action item updated')
    } catch (e) {
      toast.error(e.message)
    }
  }

  async function removeItem(item) {
    const ok = await confirm({
      title: 'Delete action item?',
      message: `"${item.task}" will be removed.`,
      confirmText: 'Delete',
      danger: true,
    })
    if (!ok) return
    try {
      await api.deleteActionItem(item.id)
      setItems(prev => prev.filter(x => x.id !== item.id))
      toast.success('Action item deleted')
    } catch (e) {
      toast.error(e.message)
    }
  }

  if (err && !items) return <ErrorState message={err} onRetry={load} />
  if (!items) return <LoadingState label="Loading action items…" />

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Action items</h2>
          <p className="mute" style={{ margin: 0 }}>
            Cross-meeting tasks extracted from your recordings
          </p>
        </div>
      </div>

      <div className="card filter-bar">
        <div className="search-field" style={{ marginBottom: 0, flex: '1 1 200px' }}>
          <Search size={16} className="search-ic" />
          <input
            type="search"
            placeholder="Search tasks, owners, meetings…"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map(s => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} aria-label="Filter by priority">
          <option value="">All priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <input
          placeholder="Owner"
          value={ownerFilter}
          onChange={e => setOwnerFilter(e.target.value)}
          style={{ width: 130 }}
          aria-label="Filter by owner"
        />
      </div>

      {!items.length ? (
        <EmptyState
          icon={CheckSquare}
          title="No action items"
          description="Action items extracted from your meeting summaries will appear here."
        />
      ) : (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="lib-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Owner</th>
                  <th>Due date</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th style={{ width: 48 }} />
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{item.task}</div>
                      <Link to={`/recordings/${item.recording_id}`} className="mute" style={{ fontSize: 12.5 }}>
                        {item.recording_title}
                      </Link>
                    </td>
                    <td>
                      <input
                        className="inline-input"
                        defaultValue={item.owner}
                        placeholder="Unassigned"
                        onBlur={e => {
                          if (e.target.value !== item.owner) patchItem(item.id, { owner: e.target.value })
                        }}
                      />
                    </td>
                    <td>
                      <input
                        className="inline-input"
                        defaultValue={item.due_date}
                        placeholder="—"
                        style={{ width: 115 }}
                        onBlur={e => {
                          if (e.target.value !== item.due_date) patchItem(item.id, { due_date: e.target.value })
                        }}
                      />
                    </td>
                    <td>
                      <select
                        value={item.priority}
                        onChange={e => patchItem(item.id, { priority: e.target.value })}
                        className={`prio-${item.priority}`}
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </td>
                    <td>
                      <select
                        value={item.status}
                        onChange={e => patchItem(item.id, { status: e.target.value })}
                      >
                        {STATUSES.map(s => (
                          <option key={s.value} value={s.value}>{s.label}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => removeItem(item)}
                        title="Delete action item"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
