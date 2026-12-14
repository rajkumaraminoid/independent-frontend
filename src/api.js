const API_URL = (import.meta.env.VITE_API_URL || '')
  .replace(/\/+$/, '')

const T = 'mn_token'

export const auth = {
  get: () => localStorage.getItem(T),
  set: t => localStorage.setItem(T, t),
  clear: () => localStorage.removeItem(T),
}

const msg = async r => {
  let d
  try {
    d = (await r.json()).detail
  } catch {}

  return Array.isArray(d)
    ? d.map(x => `${(x.loc || []).slice(1).join('.')}: ${x.msg}`).join('; ')
    : typeof d === 'string'
      ? d
      : `Request failed (${r.status})`
}

const head = h => ({
  ...(h || {}),
  ...(auth.get()
    ? { Authorization: 'Bearer ' + auth.get() }
    : {}),
})

async function raw(url, opt = {}) {
  let r

  try {
    r = await fetch(`${API_URL}/api${url}`, {
      ...opt,
      headers: head(opt.headers),
    })
  } catch {
    throw new Error(
      'Cannot reach the server. Is the backend running?'
    )
  }

  if (r.status === 401 && !url.startsWith('/auth/login')) {
    auth.clear()
    location.reload()
    throw new Error('Please log in again.')
  }

  if (!r.ok) throw new Error(await msg(r))

  return r
}

const call = async (u, o) => {
  const r = await raw(u, o)
  return r.status === 204 ? null : r.json()
}

const json = (m, b) => ({
  method: m,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(b),
})

export const api = {
  status: () => call('/auth/status'),

  me: () => call('/auth/me'),

  login: (email, password) =>
    call('/auth/login', json('POST', { email, password })),

  register: f =>
    call('/auth/register', json('POST', f)),

  refresh: () =>
    call('/auth/refresh', { method: 'POST' }),

  logout: () =>
    call('/auth/logout', { method: 'POST' }),

  updatePreferences: d =>
    call('/auth/preferences', json('PATCH', d)),

  updateProfile: d =>
    call('/auth/profile', json('PATCH', d)),

  changePassword: d =>
    call('/auth/change-password', json('POST', d)),

  dashboard: () => call('/dashboard'),

  analytics: () => call('/analytics'),

  adminUsers: () => call('/admin/users'),

  adminCreateUser: d =>
    call('/admin/users', json('POST', d)),

  adminPatchUser: (uid, d) =>
    call(`/admin/users/${uid}`, json('PATCH', d)),

  adminAuditLogs: (action = '') =>
    call(
      '/admin/audit-logs' +
      (action ? `?action=${encodeURIComponent(action)}` : '')
    ),

  adminUsage: () => call('/admin/usage'),

  adminProviders: () => call('/admin/providers'),

  orgSettings: () => call('/settings/org'),

  updateOrgSettings: d =>
    call('/admin/settings/org', json('PATCH', d)),

  list: (params = {}) => {
    const qs = new URLSearchParams()

    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        qs.set(k, String(v))
      }
    })

    const q = qs.toString()

    return call('/recordings' + (q ? '?' + q : ''))
  },

  get: id => call('/recordings/' + id),

  renameRecording: (id, title) =>
    call('/recordings/' + id, json('PATCH', { title })),

  process: id =>
    call(`/recordings/${id}/process`, { method: 'POST' }),

  reprocess: id =>
    call(`/recordings/${id}/reprocess`, { method: 'POST' }),

  remove: id =>
    call('/recordings/' + id, { method: 'DELETE' }),

  bulkDelete: ids =>
    call('/recordings/bulk-delete', json('POST', { ids })),

  rename: (id, n) =>
    call(`/recordings/${id}/speakers`, json('PATCH', n)),

  confirmSpeakers: (id, payload) =>
    call(
      `/recordings/${id}/speakers/confirm`,
      json('POST', payload)
    ),

  listVoiceProfiles: () => call('/voice-profiles'),

  deleteVoiceProfile: pid =>
    call(`/voice-profiles/${pid}`, { method: 'DELETE' }),

  mergeSpeakers: (id, source, target) =>
    call(
      `/recordings/${id}/speakers/merge`,
      json('POST', { source, target })
    ),

  splitSpeakers: (id, segment_ids, new_speaker) =>
    call(
      `/recordings/${id}/speakers/split`,
      json('POST', {
        segment_ids,
        new_speaker: new_speaker || null,
      })
    ),

  editSegments: (id, segments) =>
    call(
      `/recordings/${id}/segments`,
      json('PATCH', { segments })
    ),

  updateSummary: (id, data) =>
    call(`/recordings/${id}/summary`, json('PATCH', data)),

  regenerateSummary: (id, section, style) =>
    call(
      `/recordings/${id}/summary/regenerate`,
      json('POST', {
        section: section || null,
        style: style || null,
      })
    ),

  exportBlob: async (id, format) =>
    (await raw(`/recordings/${id}/export?format=${format}`)).blob(),

  listActionItems: (params = {}) => {
    const qs = new URLSearchParams()

    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        qs.set(k, String(v))
      }
    })

    const q = qs.toString()

    return call('/action-items' + (q ? '?' + q : ''))
  },

  createActionItem: d =>
    call('/action-items', json('POST', d)),

  updateActionItem: (id, d) =>
    call(`/action-items/${id}`, json('PATCH', d)),

  deleteActionItem: id =>
    call(`/action-items/${id}`, { method: 'DELETE' }),

  search: q =>
    call(`/search?q=${encodeURIComponent(q)}`),

  audio: async id =>
    (await raw(`/recordings/${id}/audio`)).blob(),

  upload: (
    fileOrBlob,
    duration,
    numSpeakers,
    { title = '', tags = [], languageHint = 'auto' } = {}
  ) => {
    const f = new FormData()

    const filename =
      fileOrBlob instanceof File && fileOrBlob.name
        ? fileOrBlob.name
        : 'rec.' +
          ((fileOrBlob.type || '').includes('mp4')
            ? 'm4a'
            : 'webm')

    f.append('file', fileOrBlob, filename)
    f.append('duration', duration)

    if (
      numSpeakers !== undefined &&
      numSpeakers !== null &&
      numSpeakers !== ''
    ) {
      f.append('num_speakers', numSpeakers)
    }

    f.append('title', title)

    f.append(
      'tags',
      Array.isArray(tags)
        ? JSON.stringify(tags)
        : String(tags || '')
    )

    f.append('language_hint', languageHint || 'auto')

    return call('/recordings', {
      method: 'POST',
      body: f,
    })
  },
}