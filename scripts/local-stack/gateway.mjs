// Stands in for Supabase's API gateway: /auth/v1 -> Auth, /rest/v1 -> PostgREST, and an apikey becomes the bearer token when none is sent.
import http from 'node:http'
const routes = [['/auth/v1', 54323], ['/rest/v1', 54324]]
http.createServer((req, res) => {
  const r = routes.find(([p]) => req.url.startsWith(p)); if (!r) { res.writeHead(404).end(); return }
  const headers = { ...req.headers }; if (!headers.authorization && headers.apikey) headers.authorization = `Bearer ${headers.apikey}`
  const up = http.request({ host: '127.0.0.1', port: r[1], path: req.url.slice(r[0].length) || '/', method: req.method, headers }, (u) => { res.writeHead(u.statusCode, u.headers); u.pipe(res) })
  up.on('error', () => res.writeHead(502).end('{"message":"upstream unavailable"}')); req.pipe(up)
}).listen(54321, '127.0.0.1')
