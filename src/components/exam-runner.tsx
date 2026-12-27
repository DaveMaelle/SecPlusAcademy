'use client'
import { Flag } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Choices, Confidence, Stem } from './question'
import { Rich } from './rich'
import { TaskView, type Responses } from './tasks'
import { saveItem, submitExam } from '@/app/actions/exam'
import { examUntil } from '@/lib/offline/store'
import type { PublicQuestion, PublicTask } from '@/lib/server/content'

export type RunnerItem = { position: number; response: unknown; flagged: boolean; confidence: number | null; ms: number } & ({ kind: 'question'; q: Omit<PublicQuestion, 'scenario'> & { scenario?: React.ReactNode } } | { kind: 'practical'; title: string; evidence: React.ReactNode; tasks: PublicTask[] })
type Item = RunnerItem
const answered = (i: Item) => (Array.isArray(i.response) ? i.response.length > 0 : !!i.response && Object.keys(i.response).length > 0)
export function ExamRunner({ id, title, items: initial, start, msLeft }: { id: string; title: string; items: Item[]; start: number; msLeft: number | null }) {
  const [items, setItems] = useState(initial); const [at, setAt] = useState(Math.min(Math.max(1, start), initial.length)); const [left, setLeft] = useState(msLeft); const [review, setReview] = useState(false); const [pending, setPending] = useState(0); const [trouble, setTrouble] = useState(false); const [ending, setEnding] = useState(false)
  const queue = useRef(new Map<number, Item>()); const busy = useRef(false); const shown = useRef(0); const it = items[at - 1]
  // Saves run one at a time. A failed save stays queued and is retried, so a dropped connection loses nothing already on screen.
  const flush = useCallback(async () => {
    if (busy.current) return; busy.current = true
    while (queue.current.size) { const [pos, x] = queue.current.entries().next().value!; const r = await saveItem({ exam: id, position: pos, response: x.response as never, flagged: x.flagged, confidence: x.confidence, ms: Math.round(x.ms) }).catch(() => ({ ok: false as const, reason: 'retry' as const }))
      if (r.ok || r.reason === 'closed') { if (queue.current.get(pos) === x) queue.current.delete(pos); setTrouble(false) } else { setTrouble(true); await new Promise((f) => setTimeout(f, 3000)) } setPending(queue.current.size) }
    busy.current = false
  }, [id])
  const update = (patch: Partial<Item>) => { const n = { ...it, ...patch } as Item; setItems((xs) => xs.map((x) => (x.position === n.position ? n : x))); queue.current.set(n.position, n); setPending(queue.current.size); void flush() }
  // eslint-disable-next-line react-hooks/purity -- runs only from click handlers
  const go = (to: number) => { const spent = Date.now() - shown.current; update({ ms: it.ms + spent }); shown.current = Date.now(); setReview(false); setAt(to); scrollTo({ top: 0 }) }
  const finish = useCallback(async () => { setEnding(true); while (queue.current.size && !trouble) { await flush(); await new Promise((f) => setTimeout(f, 50)) } examUntil.set(null); try { await submitExam(id) } catch (e) { if ((e as { digest?: string }).digest?.startsWith('NEXT_REDIRECT')) throw e; setEnding(false); setTrouble(true) } }, [flush, id, trouble])
  useEffect(() => { shown.current = Date.now(); if (msLeft === null) return; examUntil.set(Date.now() + msLeft); const end = performance.now() + msLeft; const t = setInterval(() => setLeft(Math.max(0, end - performance.now())), 500); return () => clearInterval(t) }, [msLeft])
  const over = left !== null && left <= 0; const fired = useRef(false); useEffect(() => { if (over && !fired.current) { fired.current = true; void finish() } }, [over, finish])
  const clock = left === null ? null : `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`; const blank = items.filter((x) => !answered(x)); const flagged = items.filter((x) => x.flagged)
  const grid = <ol className="flex flex-wrap gap-1.5">{items.map((x) => <li key={x.position}><button onClick={() => go(x.position)} aria-current={x.position === at && !review ? 'step' : undefined} aria-label={`Item ${x.position}, ${answered(x) ? 'answered' : 'not answered'}${x.flagged ? ', flagged' : ''}`} className={`num relative size-10 rounded-sm border text-sm font-semibold ${answered(x) ? 'border-[var(--m4)] bg-wash' : 'border-rule-strong bg-sheet'} ${x.position === at && !review ? 'outline-3 outline-offset-1 outline-link' : ''}`}>{x.position}{x.flagged && <Flag size={12} className="absolute right-0.5 top-0.5 fill-[var(--amber-lamp)] text-[var(--amber-lamp)]" aria-hidden />}</button></li>)}</ol>
  return <div><header className="sticky top-0 z-10 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-rule bg-paper px-4 py-3 sm:-mx-8 sm:px-8"><div><p className="font-bold">{title}</p><p role="status" className={`text-sm ${trouble ? 'text-wrong' : 'text-soft'}`}>{trouble ? 'Not saved. Retrying. Keep this tab open.' : pending ? 'Saving' : 'All answers saved'}</p></div><div className="flex items-center gap-4">{clock && <p className={`num text-xl font-bold ${left! < 300_000 ? 'text-wrong' : ''}`}><span className="sr-only">Time left </span>{clock}</p>}<button className="btn" onClick={() => { go(at); setReview(true) }}>Review and submit</button></div></header>
    {review ? <section className="max-w-3xl space-y-5"><h1>Review</h1><p>{items.length - blank.length} of {items.length} answered. {flagged.length ? `${flagged.length} flagged.` : 'None flagged.'}</p>{grid}{blank.length > 0 && <p className="text-amber">Unanswered items score zero. There is no penalty for a guess.</p>}<div className="flex flex-wrap gap-3"><button className="btn" onClick={() => setReview(false)}>Keep working</button><button className="btn btn-main" disabled={ending} onClick={finish}>{ending ? 'Submitting' : 'Submit exam'}</button></div></section>
      : <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_15rem]"><section className="min-w-0"><p className="mb-3 flex items-center justify-between text-soft"><span>Item {at} of {items.length}</span><button className="btn btn-small" aria-pressed={it.flagged} onClick={() => update({ flagged: !it.flagged })}><Flag size={15} aria-hidden className={it.flagged ? 'fill-[var(--amber-lamp)]' : ''} />{it.flagged ? 'Flagged' : 'Flag for review'}</button></p>
          <fieldset disabled={over || ending} className="contents">{it.kind === 'question' ? <div className="max-w-3xl"><Stem q={it.q} /><Choices key={at} q={it.q} picked={(it.response as string[]) ?? []} onPick={(ids) => update({ response: ids })} disabled={over || ending} /><div className="mt-5"><Confidence value={it.confidence} onChange={(v) => update({ confidence: v })} /></div></div>
            : <div className="space-y-8"><h1>{it.title}</h1>{it.evidence}{it.tasks.map((t, n) => <section key={t.id}><h2>Task {n + 1}. {t.title}</h2><p className="mb-3 mt-1 max-w-prose"><Rich>{t.instructions}</Rich></p><TaskView t={t} value={(it.response as Responses)?.[t.id]} onChange={(v) => update({ response: { ...((it.response as Responses) ?? {}), [t.id]: v } })} /></section>)}</div>}</fieldset>
          <div className="mt-8 flex justify-between border-t border-rule pt-4"><button className="btn" disabled={at === 1} onClick={() => go(at - 1)}>Previous</button><button className="btn btn-main" onClick={() => (at < items.length ? go(at + 1) : (go(at), setReview(true)))}>{at < items.length ? 'Next' : 'Review'}</button></div></section><aside aria-label="All items">{grid}</aside></div>}</div>
}
