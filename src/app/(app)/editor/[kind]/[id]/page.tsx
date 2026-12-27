import Link from 'next/link'
import { notFound } from 'next/navigation'
import { setHidden, withdraw } from '@/app/actions/editor'
import { ActButton, Editor } from '@/components/editor'
import { Crumbs } from '@/components/nav'
import type { Kind } from '@/lib/content/rules'
import { builtItem, objectiveById } from '@/lib/server/content'
import { correctionsAvailable, currentSource } from '@/lib/server/corrections'
import { blank, editorOptions, KINDS, titleOf, toText, type Row } from '@/lib/server/editor'
import { isOwner, requireUser, timedExamRunning } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

export const metadata = { title: 'Edit content' }
type Props = { params: Promise<{ kind: string; id: string }>; searchParams: Promise<{ objective?: string; version?: string }> }
const SEE: Record<Kind, (id: string) => string | null> = { lesson: (id) => `/lessons/${id}`, practical: (id) => `/labs/${id}`, acronym: () => '/acronyms', question: () => null, flashcard: () => null }
export default async function EditItem({ params, searchParams }: Props) {
  const { kind: k, id: given } = await params; const { objective: wanted, version } = await searchParams; const { supabase, timeZone } = await requireUser(); if (!(k in KINDS) || !(await isOwner()) || !correctionsAvailable()) notFound(); const kind = k as Kind
  if (await timedExamRunning()) return <p className="panel max-w-3xl">A timed exam is running, and the editor shows answers. <Link href="/exams">Finish the exam</Link> first.</p>
  const fresh = given === 'new' && (kind === 'question' || kind === 'flashcard'); if (fresh && !objectiveById.has(wanted ?? '')) notFound(); const b = fresh ? blank(kind, wanted!) : null; const id = b?.id ?? given
  const rows = b ? [] : (must(await supabase.from('content_corrections').select('*').match({ kind, content_id: id }).order('created_at', { ascending: false }).limit(50)) as Row[]); const draft = rows.find((r) => r.status === 'draft'); const live = rows.find((r) => r.status === 'live')
  const now = b ? null : currentSource(kind, id); if (!b && !now && !draft && !live) notFound(); const old = rows.find((r) => r.id === version); const from = old ?? draft; const source = b?.source ?? from?.source ?? now?.source ?? live!.source; const objective = b ? wanted! : (now?.objective ?? draft?.objective ?? live!.objective)
  const see = SEE[kind](id); const when = (s: string | null) => (s ? new Date(s).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone }) : ''); const past = rows.filter((r) => r.status !== 'draft'); const canHide = kind === 'question' || kind === 'practical' || kind === 'flashcard'
  return <div className="max-w-4xl space-y-8"><div><Crumbs trail={[['Content editor', '/editor'], [`${KINDS[kind]} ${id}`]]} /><h1>{b ? `New ${KINDS[kind].toLowerCase()}` : titleOf(kind, id, source)}</h1><p className="mt-2 text-soft">{KINDS[kind]} {id}{objective && `, objective ${objective}`}. {see && now && <Link href={see}>Open it in the app</Link>}</p></div>
    {live?.hidden && <p className="panel border-amber bg-amber-wash">This item is out of use. Publishing a new version brings it back.</p>}{draft && !old && <p className="panel">You are editing your draft from {when(draft.updated_at)}.{draft.origin === 'ai' && ' The AI tutor wrote it, and nobody has reviewed it. Check every fact and the answer key against a source.'}</p>}{old && <p className="panel">These fields hold the version from {when(old.published_at ?? old.created_at)}. Publish to bring it back.</p>}
    <Editor key={`${id}/${old?.id ?? 'now'}`} kind={kind} id={id} objective={objective} text={toText(kind, source)} shown={now && toText(kind, now.source)} draft={draft ? { id: draft.id, stamp: draft.updated_at, note: old ? '' : draft.note } : null} options={editorOptions(kind, objective, source)} />
    {past.length > 0 && <section><h2 className="mb-2">Versions</h2><ul className="divide-y divide-rule">{past.map((r) => <li key={r.id} className="py-3"><p><b>{r.status === 'live' ? (r.hidden ? 'Out of use' : 'On screen now') : r.status === 'replaced' ? 'Replaced' : 'Withdrawn'}</b>, published on {when(r.published_at)}</p><p>{r.note}</p>{r.status !== 'live' && <Link href={`/editor/${kind}/${id}?version=${r.id}`}>Load this version</Link>}</li>)}{!!builtItem(kind, id) && <li className="py-3"><b>{live ? 'Came with the app' : 'On screen now, came with the app'}</b></li>}</ul></section>}
    {!b && now && <div className="flex flex-wrap gap-3">{live && builtItem(kind, id) && <ActButton run={withdraw.bind(null, live.id)} label="Withdraw my correction" confirm="Show the version that came with the app again? Your version stays in the list above." />}{canHide && !live?.hidden && <ActButton run={setHidden.bind(null, kind, id, true)} label="Take out of use" confirm="Nobody will be asked this any more. Past answers still count." ask="Why?" danger />}</div>}</div>
}
