import Link from 'next/link'
import { notFound } from 'next/navigation'
import { discardDraft, resolveReport, setHidden, withdraw } from '@/app/actions/editor'
import { ActButton, ImportForm } from '@/components/editor'
import type { Kind } from '@/lib/content/rules'
import { builtItem, objectives } from '@/lib/server/content'
import { compile, correctionsAvailable, correctionState } from '@/lib/server/corrections'
import { findItems, KINDS, titleOf, type Row } from '@/lib/server/editor'
import { isOwner, requireUser, timedExamRunning } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'
import { ensureContent } from '@/lib/server/sync'
import { PageHead } from '@/components/ui'

export const metadata = { title: 'Content editor' }
const EXAMPLE = `- id: own-1.2-example
  topics: [1.2/cia]
  lesson: 1.2-cia-and-non-repudiation#confidentiality
  style: scenario
  difficulty: 3
  seconds: 75
  stem: "..."
  choices:
    - { id: a, text: "...", correct: true, why: "..." }
    - { id: b, text: "...", why: "...", tempting: "...", when: "..." }
    - { id: c, text: "...", why: "...", tempting: "...", when: "..." }
    - { id: d, text: "...", why: "...", tempting: "...", when: "..." }
  explanation: "..."
  clues: ["..."]
  misconception: ...
  refs: [comptia-sy0-701]`
const STATE = { live: '', changed: 'The app has a newer version of its own since you published this. Yours is still the one on screen. Compare them, then publish again or withdraw yours.', merged: 'The app now contains this version, so you can withdraw your copy.', broken: 'Not shown any more, because it does not pass the checks after the last update of the app.' }
const ORIGIN = { edit: '', import: 'Imported', ai: 'Written by the AI tutor. Not reviewed' }
const Title = ({ r }: { r: { kind: Kind; content_id: string; source?: string } }) => <><p className="text-sm text-soft">{KINDS[r.kind]} {r.content_id}</p><Link className="font-semibold wrap-anywhere" href={`/editor/${r.kind}/${r.content_id}`}>{titleOf(r.kind, r.content_id, r.source)}</Link></>
export default async function EditorPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase, timeZone } = await requireUser(); if (!(await isOwner())) notFound(); const head = <PageHead title="Content editor">Correct lessons, questions, cards, labs and acronyms. A correction has to pass the same checks as the original content, it goes live at once, and answers you gave before still count.</PageHead>
  if (!correctionsAvailable()) await ensureContent(supabase, true) // the update may have been applied a moment ago
  if (!correctionsAvailable()) return <div className="space-y-6">{head}<div className="panel !border-amber !bg-amber-wash"><p className="font-semibold">One database update is missing.</p><p className="mt-1">The editor stores corrections in tables that this database does not have yet. Apply the migration <code>20261227193407_editor_and_tutor.sql</code> from the folder <code>supabase/migrations</code>, then reload this page. Everything else in the app works without it.</p></div></div>
  if (await timedExamRunning()) return <div className="space-y-6">{head}<p className="panel">A timed exam is running, and the editor shows answers. <Link href="/exams">Finish the exam</Link> first.</p></div>
  const q = ((await searchParams).q ?? '').slice(0, 200); const [rs, cs] = await Promise.all([supabase.rpc('reports_to_review'), supabase.from('content_corrections').select('*').in('status', ['draft', 'live']).order('updated_at', { ascending: false }).limit(500)])
  const reports = must(rs) as { id: string; kind: Kind; content_id: string; reason: string; detail: string; created_at: string }[]; const rows = must(cs) as Row[]; const drafts = rows.filter((r) => r.status === 'draft'); const live = rows.filter((r) => r.status === 'live'); const hits = findItems(q); const day = (s: string) => new Date(s).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone })
  return <div className="space-y-9">{head}
    <section className="panel"><h2 className="mb-3">Find something to edit</h2><form action="/editor" className="flex flex-wrap items-end gap-3"><div className="min-w-[min(15rem,100%)] flex-1"><label htmlFor="eq">Words or an id</label><input id="eq" name="q" type="search" defaultValue={q} className="field mt-1" /></div><button className="btn btn-main">Find</button></form>
      {q && <ul className="list !-mb-5 mt-5 border-t border-rule sm:!-mb-6">{hits.map((h) => <li key={h.kind + h.id} className="row py-3"><Title r={{ kind: h.kind, content_id: h.id }} /></li>)}{!hits.length && <li className="py-3">Nothing matches. Try fewer words.</li>}{hits.length === 60 && <li className="py-3 text-soft">Only the first 60 matches are listed.</li>}</ul>}</section>
    <section><h2 className="mb-3">Reported mistakes ({reports.length})</h2>{!reports.length && <p className="panel text-soft">Nothing to look at. Use &quot;Report a mistake&quot; below any lesson, question or lab, and it will be listed here.</p>}
      {reports.length > 0 && <ul className="list">{reports.map((r) => <li key={r.id} className="space-y-2 py-4"><Title r={r} /><p><b>{r.reason}</b>{r.detail && `: ${r.detail}`}</p><p className="text-sm text-soft">Reported on {day(r.created_at)}</p><div className="flex flex-wrap gap-2"><Link className="btn btn-small btn-tint" href={`/editor/${r.kind}/${r.content_id}`}>Open in the editor</Link><ActButton run={resolveReport.bind(null, r.id, 'fixed')} label="Already corrected" /><ActButton run={resolveReport.bind(null, r.id, 'rejected')} label="Not a mistake" /></div></li>)}</ul>}</section>
    <section><h2 className="mb-3">Drafts ({drafts.length})</h2>{!drafts.length && <p className="panel text-soft">No drafts. Nobody sees a draft until you publish it.</p>}
      {drafts.length > 0 && <ul className="list">{drafts.map((r) => { const { issues } = compile(r.kind, r.content_id, r.objective, r.source); return <li key={r.id} className="space-y-2 py-4"><Title r={r} /><p className="text-sm text-soft">{[ORIGIN[r.origin], issues.length ? `${issues.length} ${issues.length === 1 ? 'point' : 'points'} to correct` : 'Passes the checks', `changed on ${day(r.updated_at)}`].filter(Boolean).join('. ')}</p><ActButton run={discardDraft.bind(null, r.id)} label="Delete draft" confirm="Delete this draft? It cannot be brought back." danger /></li> })}</ul>}</section>
    <section><h2 className="mb-3">Your corrections ({live.length})</h2>{!live.length && <p className="panel text-soft">None yet. The app shows its content exactly as it was built.</p>}
      {live.length > 0 && <ul className="list">{live.map((r) => { const s = correctionState(r.id); const fresh = !builtItem(r.kind, r.content_id); return <li key={r.id} className="space-y-2 py-4"><Title r={r} /><p>{r.note}</p><p className="text-sm text-soft">{r.hidden ? 'Out of use' : fresh ? 'New item' : 'Correction'}, published on {day(r.published_at!)}</p>{s && s.state !== 'live' && <p className="rounded-xl bg-amber-wash px-4 py-2.5">{STATE[s.state]} {s.issues.slice(0, 3).join('. ')}</p>}
        {fresh ? (r.kind !== 'lesson' && r.kind !== 'acronym' && <ActButton run={setHidden.bind(null, r.kind, r.content_id, !r.hidden)} label={r.hidden ? 'Bring back' : 'Take out of use'} ask={r.hidden ? undefined : 'Why?'} />) : <ActButton run={withdraw.bind(null, r.id)} label="Withdraw" confirm="Show the version that came with the app again? Your version stays in the history of this item." />}</li> })}</ul>}
      {live.length > 0 && <p className="mt-4 max-w-prose"><a className="btn" href="/api/editor" download>Export corrections</a><span className="mt-2 block text-sm text-soft">The file can be merged into the project with <code>npm run corrections -- file.json</code>. After that, the corrections are part of the app itself.</span></p>}</section>
    <div className="grid items-start gap-6 xl:grid-cols-2"><section className="panel"><h2 className="mb-3">Write something new</h2><div className="grid gap-6 sm:grid-cols-2">{(['question', 'flashcard'] as const).map((k) => <form key={k} action={`/editor/${k}/new`} className="flex items-end gap-3"><label className="flex-1">{KINDS[k]} for objective<select name="objective" className="field mt-1 font-normal">{objectives.map((o) => <option key={o.id}>{o.id}</option>)}</select></label><button className="btn">Start</button></form>)}</div></section>
    <section className="panel"><h2 className="mb-2">Import</h2><p className="mb-4 max-w-prose text-soft">A list of questions or flashcards in YAML or JSON, at most 200 at a time. Each one becomes a draft that you check and publish yourself. An id that exists already becomes a correction of that item. Import only material that you wrote or may use, and never real exam questions.</p><ImportForm /><details className="mt-4"><summary className="cursor-pointer font-semibold">Format of a question</summary><pre className="log mt-2">{EXAMPLE}</pre><p className="mt-2 text-sm text-soft">A flashcard has id, topic, kind (definition, comparison, scenario, cloze or acronym), front and back.</p></details></section></div></div>
}
