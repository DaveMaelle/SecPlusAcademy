// Offline support. This worker stores ONE page (/offline) and the static files that page needs, nothing else.
// It never stores answers of the server, pages with personal data, cookies or tokens. Study material lives in IndexedDB.
const SHELL = 'spa-shell'
const PAGE = '/offline'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('message', (e) => {
  if (e.data === 'prepare') e.waitUntil(prepare().then(() => e.ports[0]?.postMessage('ready'), () => e.ports[0]?.postMessage('failed')))
})

async function get(url) { const r = await fetch(url, { credentials: 'omit', cache: 'no-cache' }); if (!r.ok || r.redirected) throw new Error(`${url}: ${r.status}`); return r }
async function prepare() {
  const page = await get(PAGE); const html = await page.text(); const cache = await caches.open(SHELL); const seen = new Set()
  const files = (text, base) => [...text.matchAll(/(?:\/_next\/)?static\/[\w\-./~%]+\.(?:js|css|woff2)/g)].map((m) => new URL(m[0].startsWith('/') ? m[0] : `/_next/${m[0]}`, base).pathname)
  const store = async (path) => {
    if (seen.has(path)) return; seen.add(path); const had = await cache.match(path); const r = had ?? (await get(path)); if (!had) await cache.put(path, r.clone())
    if (path.endsWith('.css')) { const css = await r.text(); await Promise.all([...css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)].map((m) => store(new URL(m[1], new URL(path, self.location.origin)).pathname))) }
  }
  await Promise.all(files(html, self.location.origin).map(store))
  // The page goes in last, with only the two headers it needs, so an interrupted update leaves the previous version working.
  await cache.put(PAGE, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': page.headers.get('Content-Security-Policy') ?? '' } }))
  for (const k of await cache.keys()) { const p = new URL(k.url).pathname; if (p !== PAGE && !seen.has(p)) await cache.delete(k) }
}

// Reading must not create the cache again after signing out has removed it.
const kept = (path) => caches.match(path, { cacheName: SHELL })
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== self.location.origin) return
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(async () => { const page = await kept(PAGE); return !page ? Response.error() : url.pathname === PAGE ? page : Response.redirect(PAGE, 302) }))
  } else if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(kept(url.pathname).then((r) => r ?? fetch(e.request)))
  }
})
