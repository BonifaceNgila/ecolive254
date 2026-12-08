// Small fetch wrapper for the Node CMS API.
const BASE = import.meta.env.VITE_API_BASE || '/api'
const TOKEN_KEY = 'wfs_admin_token'

export const auth = {
  get token() {
    try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
  },
  set(token) {
    try { token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY) } catch { /* storage blocked */ }
  },
}

export async function api(path, { method = 'GET', body, headers = {} } = {}) {
  // credentials: also send the HttpOnly session cookie, for hosts whose proxy strips X-Auth-Token
  const opts = { method, headers: { ...headers }, credentials: 'same-origin' }
  if (/^\/?(admin|auth)\//.test(path)) opts.cache = 'no-store'
  if (auth.token) opts.headers['X-Auth-Token'] = auth.token
  if (body instanceof FormData) opts.body = body
  else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json'
    opts.body = JSON.stringify(body)
  }
  const res = await fetch(`${BASE}/${path.replace(/^\//, '')}`, opts)
  let data = null
  try { data = await res.json() } catch { /* empty body */ }
  if (!res.ok) {
    // No JSON error means the app itself didn't answer (it's restarting, stopped, or the host's proxy failed).
    const unreachable = !data?.error && res.status >= 500
    const err = new Error(data?.error || (unreachable
      ? `The website's server isn't responding right now (${res.status}). Please wait a minute and try again.`
      : `Request failed (${res.status})`))
    err.status = res.status
    if (res.status === 401 && path.startsWith('admin')) {
      auth.set(null)
      window.dispatchEvent(new Event('wfs:logout'))
    }
    throw err
  }
  return data
}

/**
 * Upload any supported file (image, document, video, audio) for stories.
 * Resolves to { url, name, size, mime, kind, ext }. onProgress gets 0–100.
 */
export function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${BASE}/admin/files`)
    if (auth.token) xhr.setRequestHeader('X-Auth-Token', auth.token)
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100)) }
    xhr.onload = () => {
      let data = null
      try { data = JSON.parse(xhr.responseText) } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300 && data) return resolve(data)
      if (xhr.status === 401) { auth.set(null); window.dispatchEvent(new Event('wfs:logout')) }
      reject(new Error(data?.error || (xhr.status === 413 ? 'That file is too large for the server.' : `Upload failed (${xhr.status}).`)))
    }
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection and try again.'))
    const fd = new FormData()
    fd.append('file', file)
    xhr.send(fd)
  })
}

export function uploadImage(file) {
  const fd = new FormData()
  fd.append('file', file)
  return api('admin/upload', { method: 'POST', body: fd })
}
