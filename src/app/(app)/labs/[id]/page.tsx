import Link from 'next/link'
import { notFound } from 'next/navigation'
import { startPractical } from '@/app/actions/practical'
import { StudyClock } from '@/components/clock'
import { Evidence } from '@/components/evidence'
import { ReportButton } from '@/components/lesson-tools'
import { LabHelp } from '@/components/tutor'
import { Prose } from '@/components/markdown'
import { Crumbs } from '@/components/nav'
import { PracticalRunner } from '@/components/practical-runner'
import { TaskView } from '@/components/tasks'
import { Objective, PageHead } from '@/components/ui'
import type { TaskResult } from '@/lib/engine/grade'
import { lessonById, practicalById, publicTasks, type Mode } from '@/lib/server/content'
import { practicalAttempts } from '@/lib/server/progress'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

const MODES: [Mode, string, string][] = [['guided', 'Guided', 'Every task comes with step-by-step help. Good for a first try. It does not count toward mastery.'], ['independent', 'Independent', 'Only the goals and the evidence. Hints are available, and each one lowers what the result says about your mastery.'], ['assessment', 'Assessment', 'No hints and no solution until you submit.']]
export default async function Practical({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ attempt?: string }> }) {
  const { supabase, timeZone } = await requireUser(); const p = practicalById.get((await params).id); if (!p) notFound(); const { attempt } = await searchParams
  const head = <div><Crumbs trail={[['Labs and PBQs', '/labs'], [p.title]]} /><PageHead title={p.title}><span className="num flex flex-wrap items-center gap-3"><Objective o={p.objective} link /><span>{p.kind === 'lab' ? 'Lab' : 'PBQ'}, a simulation</span><span>About {p.minutes} minutes</span></span></PageHead></div>
  const row = attempt && /^[0-9a-f-]{36}$/.test(attempt) ? (await supabase.from('practical_attempts').select('*').eq('id', attempt).eq('practical_id', p.id).maybeSingle()).data : null
  if (!row) { const past = (await practicalAttempts()).filter((a) => a.practical_id === p.id)
    return <div className="space-y-7">{head}<div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]"><section className="panel"><h2>Goals</h2><ul className="mt-2 list-disc space-y-1 pl-5 marker:text-link">{p.goals.map((g) => <li key={g}>{g}</li>)}</ul><p className="mt-4 border-t border-rule pt-4">Prepare with {p.lessons.map((l, i) => <span key={l}>{i > 0 && ', '}<Link href={`/lessons/${l}`}>{lessonById.get(l)!.title}</Link></span>)}.</p></section>
      <section><h2 className="sr-only">Choose a mode</h2><ul className="list">{MODES.map(([m, t, d]) => <li key={m} className="flex flex-wrap items-center justify-between gap-4 py-5"><div className="min-w-0 flex-1 basis-64"><p className="font-bold">{t}</p><p className="text-soft">{d}</p></div><form action={startPractical.bind(null, p.id, m)}><button className={`btn ${m === 'guided' && !past.length ? 'btn-main' : ''}`}>Start {t.toLowerCase()}</button></form></li>)}</ul></section></div>
      {past.length > 0 && <section><h2 className="mb-3">Your attempts</h2><ul className="list">{past.map((a) => <li key={a.id} className="row flex justify-between gap-4 py-3"><Link href={`/labs/${p.id}?attempt=${a.id}`}>{new Date(a.started_at).toLocaleString('en-US', { timeZone, dateStyle: 'medium', timeStyle: 'short' })}, {a.mode}</Link><span className="num">{a.status === 'submitted' ? `${Number(a.points_earned)} of ${Number(a.points_possible)}` : 'In progress'}</span></li>)}</ul></section>}</div> }
  must({ data: row, error: null }); const done = row.status === 'submitted'; const tasks = publicTasks(p, row.mode as Mode, row.id); const results = (row.results ?? []) as TaskResult[]
  const why = (id: string) => { const t = p.tasks.find((x) => x.id === id)!; const list = t.kind === 'table' ? t.rows : t.kind === 'select' ? t.options : t.items; return Object.fromEntries((list as { id: string; why: string }[]).map((x) => [x.id, x.why])) }
  return <div className="space-y-8">{head}{!done && <StudyClock activity="practical" refId={p.id} />}
    {done && <section className="panel" role="status"><h2>{Number(row.points_earned)} of {Number(row.points_possible)} points</h2><p className="mt-1 text-soft">{row.mode[0].toUpperCase() + row.mode.slice(1)} mode{row.hints_used ? `, ${row.hints_used} hint${row.hints_used > 1 ? 's' : ''} used` : ''}.</p><form action={startPractical.bind(null, p.id, row.mode)} className="mt-3"><button className="btn">Start again with a clean copy</button></form></section>}
    <div className="@container"><div className="grid items-start gap-6 @min-[78rem]:grid-cols-2"><div className="panel min-w-0 @min-[78rem]:sticky @min-[78rem]:top-[calc(var(--bar)+1.5rem)] @min-[78rem]:max-h-[calc(100dvh-var(--bar)-3rem)] @min-[78rem]:overflow-y-auto"><Evidence p={p} /></div><div className="panel min-w-0">{!done && row.mode !== 'assessment' && <div className="mb-6 empty:hidden"><LabHelp id={p.id} title={p.title} /></div>}{!done ? <PracticalRunner attempt={row.id} tasks={tasks} initial={row.responses ?? {}} hints={row.mode === 'independent'} /> : <div className="space-y-10">{tasks.map((t, i) => { const r = results.find((x) => x.id === t.id)!; return <section key={t.id}><h2 className="mb-3">Task {i + 1}. {t.title} <span className="num font-normal text-soft">{r.earned} of {r.possible}</span></h2><TaskView t={t} value={row.responses?.[t.id]} onChange={async () => { 'use server' }} result={r} why={why(t.id)} /></section> })}
        <section><h2>Walkthrough</h2><div className="read mt-2 !text-[1.05rem]"><Prose>{p.solution}</Prose></div></section><section><h2>Common mistakes</h2><ul className="mt-2 list-disc space-y-1 pl-5">{p.mistakes.map((m) => <li key={m}>{m}</li>)}</ul></section><ReportButton kind="practical" id={p.id} /></div>}</div></div></div></div>
}
