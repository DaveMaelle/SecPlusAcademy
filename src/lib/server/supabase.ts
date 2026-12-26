import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export function env() {
  const url = process.env.SUPABASE_URL; const key = process.env.SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw Object.assign(new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are not set'), { digest: 'NOT_CONFIGURED' })
  return { url, key }
}
// The browser never talks to Supabase, so the session cookie can be hidden from scripts.
export const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIES !== 'local-test', path: '/' }

/** A client that acts as the signed-in user. Every query it makes is subject to row-level security. */
export async function db() {
  const store = await cookies(); const { url, key } = env()
  return createServerClient(url, key, { cookieOptions, cookies: {
    getAll: () => store.getAll(),
    setAll: (list) => { try { list.forEach(({ name, value, options }) => store.set(name, value, options)) } catch { /* rendering a page: proxy.ts refreshes the cookie instead */ } },
  } })
}
export class DbError extends Error { digest = 'DB_UNAVAILABLE' }
/** Unwraps a Supabase result, turning a failure into an error that the error page can explain. */
export function must<T>(r: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (r.error) { console.error('database:', r.error.code, r.error.message); throw new DbError(r.error.message) }
  return r.data as NonNullable<T>
}
/** Reads every row. Supabase returns at most 1,000 per request, which would silently truncate a long study history. */
export async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string; code?: string } | null }>): Promise<T[]> {
  const out: T[] = []; const size = 1000
  for (let from = 0; ; from += size) { const rows = must(await page(from, from + size - 1)) as T[]; out.push(...rows); if (rows.length < size) return out }
}
