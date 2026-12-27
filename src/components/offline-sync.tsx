'use client'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { signOut } from '@/app/actions/auth'
import { refresh, sync, used, waiting, wipe, type Sync } from '@/lib/offline/store'

const watch = (f: () => void) => { addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } }
export const useOnline = () => useSyncExternalStore(watch, () => navigator.onLine, () => true)

/** A phone wakes an app without loading it again, and a weak network can return without any event. So whatever still waits is also sent on waking and every half minute. */
export function useRetry(tell: (r: Sync) => void) {
  useEffect(() => {
    const go = () => { if (document.visibilityState !== 'visible' || !used()) return; void waiting().then((w) => (w.length ? sync() : null)).then((r) => { if (r && r.state !== 'offline') tell(r) }).catch(() => {}) }
    const id = setInterval(go, 30_000); document.addEventListener('visibilitychange', go); return () => { clearInterval(id); document.removeEventListener('visibilitychange', go) }
  }, [tell])
}
/** In the app: sends what was done offline, says what happened to it, and tells when the connection is gone. */
export function OfflineSync({ theme, scale }: { theme: string; scale: number }) {
  const online = useOnline(); const [message, setMessage] = useState('')
  useRetry(useCallback((r) => { if (r.message) setMessage(r.message) }, []))
  useEffect(() => { try { if (used()) localStorage.setItem('look', JSON.stringify({ theme, scale })) } catch { /* private mode */ } }, [theme, scale])
  useEffect(() => { if (!online || !used()) return; let on = true; void sync().then((r) => { if (on && r.message) setMessage(r.message); if (r.state === 'idle' || r.state === 'done') return refresh() }).catch(() => {}); return () => { on = false } }, [online])
  return <div role="status">{!online ? <p className="panel mb-6 border-amber bg-amber-wash">No internet, so answers on this page cannot be saved. <a href="/offline">Offline study</a> works with what you downloaded.</p>
    : message && <p className="panel mb-6 flex items-start justify-between gap-4"><span>From offline study: {message}</span><button className="btn btn-small" onClick={() => setMessage('')}>Close</button></p>}</div>
}
/** Signing out removes the offline data too, but never without a warning when results would be lost. */
export function SignOut() {
  const [left, setLeft] = useState(0); const [busy, setBusy] = useState(false)
  const go = async (force: boolean) => { setBusy(true); if (used()) { if (!force) { await sync().catch(() => {}); const n = (await waiting().catch(() => [])).length; if (n) { setLeft(n); setBusy(false); return } } await wipe().catch(() => {}) } await signOut() }
  return left ? <div className="panel max-w-sm space-y-3 border-amber bg-amber-wash" role="alert"><p>{left === 1 ? 'One result from offline study is' : `${left} results from offline study are`} not saved yet. Signing out now deletes {left === 1 ? 'it' : 'them'}.</p><p className="flex flex-wrap gap-2"><button className="btn" onClick={() => setLeft(0)}>Stay signed in</button><button className="btn btn-danger" disabled={busy} onClick={() => go(true)}>Delete and sign out</button></p></div>
    : <button className="btn" disabled={busy} onClick={() => go(false)}>Sign out</button>
}
/** After an account was deleted, nothing of it stays in the browser either. */
export function Wipe() { useEffect(() => { void wipe().catch(() => {}) }, []); return null }
