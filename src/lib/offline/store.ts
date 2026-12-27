'use client'
import type { Entry, OffCard, Pack, SyncResult } from './types'

// IndexedDB. It holds downloaded study material and results that wait for the internet, never a password, cookie or token.
const NAME = 'spa-offline'; const STORES = { packs: 'domain', cards: 'key', queue: 'id', meta: 'key' } as const; type Store = keyof typeof STORES
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { for (const [n, k] of Object.entries(STORES)) r.result.createObjectStore(n, { keyPath: k }) }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
async function run<T>(stores: Store[], mode: IDBTransactionMode, work: (s: (n: Store) => IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open(); try { return await new Promise<T | undefined>((ok, no) => { const t = db.transaction(stores, mode); const r = work((n) => t.objectStore(n)); t.oncomplete = () => ok(r ? r.result : undefined); t.onerror = () => no(t.error); t.onabort = () => no(t.error) }) } finally { db.close() }
}
const FLAG = 'offline-used'; const flag = (on: boolean) => { try { if (on) localStorage.setItem(FLAG, '1'); else localStorage.removeItem(FLAG) } catch { /* private mode */ } }
/** Cheap check that avoids opening a database for everybody who never used offline mode. */
export const used = () => { try { return localStorage.getItem(FLAG) === '1' } catch { return false } }
/** Downloaded questions contain their answers, so the offline page stays closed while a timed exam runs in this browser. */
export const examUntil = {
  get: () => { try { const t = Number(localStorage.getItem('exam-until')); return t > Date.now() ? t : null } catch { return null } },
  set: (t: number | null) => { try { if (t) localStorage.setItem('exam-until', String(t)); else localStorage.removeItem('exam-until') } catch { /* private mode */ } },
}
export const allPacks = async () => (await run<Pack[]>(['packs'], 'readonly', (s) => s('packs').getAll())) ?? []
export const allCards = async () => (await run<OffCard[]>(['cards'], 'readonly', (s) => s('cards').getAll())) ?? []
export const waiting = async () => (await run<Entry[]>(['queue'], 'readonly', (s) => s('queue').getAll())) ?? []
export async function getMeta<T>(key: string): Promise<T | undefined> { return (await run<{ key: string; value: T } | undefined>(['meta'], 'readonly', (s) => s('meta').get(key)))?.value }
export const setMeta = (key: string, value: unknown) => run(['meta'], 'readwrite', (s) => { s('meta').put({ key, value }) })
/** Replaces one domain. A card with a review that still waits keeps its local date, so that a new download cannot undo it. */
export async function savePack(p: Pack) {
  flag(true); const busy = new Set((await waiting()).flatMap((e) => (e.type === 'review' ? [e.key] : []))); const old = (await allCards()).filter((c) => (c.objective ?? '1')[0] === p.domain && !busy.has(c.key))
  await run(['packs', 'cards', 'meta'], 'readwrite', (s) => { for (const c of old) s('cards').delete(c.key); for (const c of p.cards) if (!busy.has(c.key)) s('cards').put(c); s('packs').put({ ...p, cards: [] }); s('meta').put({ key: 'owner', value: p.owner }) })
}
export async function dropPack(domain: string) {
  const busy = new Set((await waiting()).flatMap((e) => (e.type === 'review' ? [e.key] : []))); const old = (await allCards()).filter((c) => (c.objective ?? '1')[0] === domain && !busy.has(c.key))
  await run(['packs', 'cards'], 'readwrite', (s) => { for (const c of old) s('cards').delete(c.key); s('packs').delete(domain) })
}
/** Identity and time of one result. */
export const stamp = () => ({ id: crypto.randomUUID() as string, at: Date.now() })
/** The result and the new local state are written in one transaction, so a closed tab cannot lose one of them. */
export const record = (e: Entry, card?: OffCard) => run(['queue', 'cards'], 'readwrite', (s) => { s('queue').put(e); if (card) s('cards').put(card) })
export async function markRead(lesson: string, anchor: string, domain: string, e: Entry) { const p = (await allPacks()).find((x) => x.domain === domain); if (p) { const l = p.lessons.find((x) => x.id === lesson); if (l && !l.read.includes(anchor)) l.read.push(anchor) } await run(['packs', 'queue'], 'readwrite', (s) => { if (p) s('packs').put(p); s('queue').put(e) }) }
/** Removes every trace of offline use from this browser: study material, waiting results, the stored page and its worker. */
export async function wipe() {
  flag(false); await new Promise<void>((ok) => { const r = indexedDB.deleteDatabase(NAME); r.onsuccess = r.onerror = r.onblocked = () => ok() })
  for (const r of await navigator.serviceWorker?.getRegistrations().catch(() => []) ?? []) await r.unregister()
  for (const k of await caches?.keys().catch(() => []) ?? []) if (k.startsWith('spa-')) await caches.delete(k)
}

/** Installs the worker and lets it store the offline page with everything that page needs. */
export async function prepare(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false
  try {
    await navigator.serviceWorker.register('/sw.js', { scope: '/' }); const reg = await navigator.serviceWorker.ready
    const ok = await new Promise<boolean>((done) => { const c = new MessageChannel(); const t = setTimeout(() => done(false), 60_000); c.port1.onmessage = (m) => { clearTimeout(t); done(m.data === 'ready') }; reg.active!.postMessage('prepare', [c.port2]) })
    if (ok) await setMeta('shell', Date.now()); return ok
  } catch { return false }
}
export type Download = { ok: true } | { ok: false; message: string; signin?: boolean }
export async function download(domain: string): Promise<Download> {
  let r: Response; try { r = await fetch(`/api/offline?domain=${domain}`, { cache: 'no-store' }) } catch { return { ok: false, message: 'No internet, so nothing was downloaded.' } }
  if (r.status === 401) return { ok: false, message: 'Sign in first, then download again.', signin: true }
  if (!r.ok) return { ok: false, message: ((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'The download failed. Try again.' }
  const pack = (await r.json()) as Pack; const owner = await getMeta<string>('owner'); if (owner && owner !== pack.owner) return { ok: false, message: 'This browser holds offline data of a different account. Remove it first.' }
  try { await savePack(pack) } catch { return { ok: false, message: 'This device has no room for the download.' } } return { ok: true }
}
/** Brings downloads up to date in the background, at most twice a day, and only after everything that waited was saved. */
export async function refresh(): Promise<void> {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData || (await waiting()).length) return; const old = Date.now() - 12 * 3_600_000
  if (((await getMeta<number>('shell')) ?? 0) < old) await prepare()
  for (const p of await allPacks()) if (Date.parse(p.at) < old && !(await download(p.domain)).ok) return
}

export type Sync = { state: 'idle' | 'done' | 'offline' | 'signin' | 'error'; message: string }
let running: Promise<Sync> | null = null
/** Sends what is waiting. An entry leaves the queue only after the server has answered for it. */
export function sync(): Promise<Sync> { running ??= send().finally(() => { running = null }); return running }
async function send(): Promise<Sync> {
  let newer = 0; let changed = 0; let saved = 0; let invalid = 0
  for (;;) {
    const q = (await waiting()).sort((a, b) => a.at - b.at).slice(0, 100); if (!q.length) break; const owner = await getMeta<string>('owner')
    let r: Response; try { r = await fetch('/api/offline', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ owner, entries: q }) }) } catch { return { state: 'offline', message: 'No internet. Your results stay on this device until the connection returns.' } }
    if (r.status === 401) return { state: 'signin', message: 'Sign in again to save the results that are waiting on this device.' }
    if (!r.ok) return { state: 'error', message: ((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'The results could not be saved yet. They stay on this device.' }
    const done = ((await r.json()) as SyncResult).results; for (const x of done) { if (x.status === 'newer') newer++; else if (x.status === 'changed') changed++; else if (x.status === 'saved') saved++; else invalid++ }
    await run(['queue'], 'readwrite', (s) => { for (const x of done) s('queue').delete(x.id) }); if (!done.length) return { state: 'error', message: 'The server did not accept the results. They stay on this device.' }
  }
  if (!saved && !newer && !changed && !invalid) return { state: 'idle', message: '' }
  const n = (k: number, one: string, many: string) => (k ? `${k} ${k === 1 ? one : many}` : ''); const message = [n(saved, 'result was saved.', 'results were saved.'), n(newer, 'card had a newer review on another device, which was kept.', 'cards had newer reviews on another device, which were kept.'), n(changed, 'question was corrected since the download, so its answer was not counted.', 'questions were corrected since the download, so their answers were not counted.'), n(invalid, 'result could not be used.', 'results could not be used.')].filter(Boolean).join(' ')
  await setMeta('lastSync', { at: Date.now(), message }); return { state: 'done', message }
}
