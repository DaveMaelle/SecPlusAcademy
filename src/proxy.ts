import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PUBLIC = ['/login', '/setup', '/forgot', '/offline', '/auth/'] // the offline page holds nothing personal; its data lives in the browser

/** Refreshes the session cookie, sends signed-out visitors to the sign-in page and sets a per-request content security policy. */
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64'); const dev = process.env.NODE_ENV === 'development'
  const csp = [`default-src 'self'`, `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data:`, `font-src 'self' data:`,
    `connect-src 'self'`, `worker-src 'self'`, `manifest-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`].join('; ')
  const headers = new Headers(request.headers); headers.set('x-nonce', nonce); headers.set('Content-Security-Policy', csp)
  let response = NextResponse.next({ request: { headers } })
  const url = process.env.SUPABASE_URL; const key = process.env.SUPABASE_PUBLISHABLE_KEY; let signedIn = false
  if (url && key) {
    const secure = process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIES !== 'local-test'
    const supabase = createServerClient(url, key, { cookieOptions: { httpOnly: true, sameSite: 'lax', secure, path: '/' }, cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, extra) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value)); headers.set('cookie', request.cookies.toString())
        response = NextResponse.next({ request: { headers } })
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options)); Object.entries(extra).forEach(([k, v]) => response.headers.set(k, v))
      },
    } })
    signedIn = !!(await supabase.auth.getClaims().catch(() => ({ data: null }))).data?.claims
  }
  const path = request.nextUrl.pathname
  if (!signedIn && !PUBLIC.some((p) => path === p || path.startsWith(p === '/auth/' ? p : `${p}/`))) {
    if (path.startsWith('/api/')) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
    const to = request.nextUrl.clone(); to.pathname = '/login'; to.search = path === '/' ? '' : `?next=${encodeURIComponent(path)}`; return NextResponse.redirect(to)
  }
  response.headers.set('Content-Security-Policy', csp); return response
}
export const config = { matcher: [{ source: '/((?!_next/static|_next/image|favicon.ico|apple-icon.png|icons/|sw.js|manifest.webmanifest).*)', missing: [{ type: 'header', key: 'next-router-prefetch' }] }] }
