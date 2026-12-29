const tokens = new Map()
const DB_NAME = 'kixikila-tab-sessions'
const STORE_NAME = 'clients'

function openTokenDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function saveToken(clientId, token) {
  const db = await openTokenDb()
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    if (token) store.put(token, clientId)
    else store.delete(clientId)
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

async function getToken(clientId) {
  if (tokens.has(clientId)) return tokens.get(clientId)
  const db = await openTokenDb()
  const token = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const request = tx.objectStore(STORE_NAME).get(clientId)
    request.onsuccess = () => resolve(request.result || '')
    request.onerror = () => reject(request.error)
  })
  db.close()
  if (token) tokens.set(clientId, token)
  return token
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('message', (event) => {
  const clientId = event.source && event.source.id
  if (!clientId || event.data?.type !== 'SET_TOKEN') return
  const token = event.data.token || ''
  if (token) tokens.set(clientId, token)
  else tokens.delete(clientId)
  event.waitUntil(saveToken(clientId, token))
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin) return
  if (event.request.headers.get('authorization')) return

  const clientId = event.clientId || event.resultingClientId
  event.respondWith((async () => {
    const token = clientId ? await getToken(clientId) : ''
    const headers = new Headers(event.request.headers)
    if (token) headers.set('authorization', `Bearer ${token}`)
    else headers.set('x-tab-session', 'anonymous')
    return fetch(new Request(event.request, { headers }))
  })())
})
