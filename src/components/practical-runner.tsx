'use client'
import { useEffect, useRef, useState } from 'react'
import { Rich } from './rich'
import { TaskView, type Responses } from './tasks'
import { savePractical, submitPractical, takeHint } from '@/app/actions/practical'
import type { PublicTask } from '@/lib/server/content'

export function PracticalRunner({ attempt, tasks, initial, hints }: { attempt: string; tasks: PublicTask[]; initial: Responses; hints: boolean }) {
  const [r, setR] = useState(initial); const [hint, setHint] = useState<Record<string, string>>({}); const [save, setSave] = useState<'saved' | 'saving' | 'offline'>('saved'); const [busy, setBusy] = useState(false); const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } let stop = false; let id: ReturnType<typeof setTimeout>; const push = async () => { const ok = await savePractical(attempt, r).catch(() => false); if (stop) return; setSave(ok ? 'saved' : 'offline'); if (!ok) id = setTimeout(push, 4000) }; id = setTimeout(push, 500); return () => { stop = true; clearTimeout(id) } }, [r, attempt])
  const change = (id: string, v: unknown) => { setSave('saving'); setR({ ...r, [id]: v }) }
  return <div className="space-y-10">{tasks.map((t, i) => <section key={t.id} aria-labelledby={`t-${t.id}`}><h2 id={`t-${t.id}`}>Task {i + 1}. {t.title} <span className="font-normal text-soft">{t.points} points</span></h2><p className="mt-1 mb-4 max-w-prose"><Rich>{t.instructions}</Rich></p>
      {t.guided && <p className="mb-4 max-w-prose border-l-4 border-[var(--m4)] pl-4"><b>Step by step.</b> <Rich>{t.guided}</Rich></p>}<TaskView t={t} value={r[t.id]} onChange={(v) => change(t.id, v)} />{hints && (hint[t.id] ? <p className="mt-3 max-w-prose border-l-4 border-[var(--m4)] pl-4"><b>Hint:</b> <Rich>{hint[t.id]}</Rich></p> : <button className="btn btn-small mt-3" onClick={async () => { try { const h = await takeHint(attempt, t.id); setHint({ ...hint, [t.id]: h }) } catch { setSave('offline') } }}>Show a hint</button>)}</section>)}
    <div className="flex flex-wrap items-center gap-4 border-t border-rule pt-5"><button className="btn btn-main" disabled={busy} onClick={async () => { setBusy(true); try { await submitPractical(attempt, r) } catch (e) { if ((e as { digest?: string }).digest?.startsWith('NEXT_REDIRECT')) throw e; setSave('offline'); setBusy(false) } }}>{busy ? 'Grading' : 'Submit for grading'}</button><p role="status" className={save === 'offline' ? 'text-wrong' : 'text-soft'}>{save === 'saved' ? 'All work saved' : save === 'saving' ? 'Saving' : 'Not saved. Retrying.'}</p></div></div>
}
