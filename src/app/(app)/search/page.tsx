import Link from 'next/link'
import GithubSlugger from 'github-slugger'
import { search, type Doc } from '@/lib/engine/search'
import { acronymEntries, lessons, manifest, practicals, protocols, release, topics } from '@/lib/server/content'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

export const metadata = { title: 'Search' }
const plain = (s: string) => s.replace(/^::+.*$/gm, ' ').replace(/[*_`|#>]/g, ' ').replace(/\]\([^)]*\)/g, ' ').replace(/\[/g, '').replace(/-{3,}/g, ' ').replace(/\s+/g, ' ')
let docs: Doc[] | undefined; let made = ''
function index(): Doc[] {
  if (docs && made === release.hash) return docs; made = release.hash; const entries = new Map(acronymEntries.map((e) => [e.id, e])); const taught = new Set(lessons.flatMap((l) => Object.keys(l.topics)))
  docs = [...lessons.flatMap((l) => { const s = new GithubSlugger(); return l.body.split(/^(?=##+ )/m).filter((x) => x.startsWith('##')).map((x) => { const t = x.match(/^##+ (.+)/)![1].replace(/[*_`]/g, ''); return { kind: 'Lesson', title: t, text: `${l.title}. ${plain(x.slice(x.indexOf('\n') + 1))}`, href: `/lessons/${l.id}#${s.slug(t)}`, objective: l.objective } }) }),
    ...topics.filter((t) => !taught.has(t.id)).map((t) => ({ kind: 'Topic, not written yet', title: t.title, text: `Objective ${t.objective}, topic ${t.number}.`, href: `/curriculum/${t.objective}`, objective: t.objective })), ...manifest.acronyms.map((a) => ({ kind: 'Acronym', title: a.acronym, text: `${a.officialExpansion}. ${entries.get(a.id)?.definition ?? ''}`, href: '/acronyms' })), ...protocols.map((p) => ({ kind: 'Protocol', title: `${p.name}${p.ports.length ? ` (${[...new Set(p.ports.map((x) => `${x.transport} ${x.port}`))].join(', ')})` : ''}`, text: `${p.full}. ${p.purpose} ${p.protection}`, href: `/ports?q=${encodeURIComponent(p.name.split(' ')[0])}` })),
    ...practicals.map((p) => ({ kind: p.kind === 'lab' ? 'Lab' : 'PBQ', title: p.title, text: p.goals.join('. '), href: `/labs/${p.id}`, objective: p.objective }))]; return docs
}
const Mark = ({ text, q }: { text: string; q: string }) => { const ws = q.split(/\s+/).filter((w) => w.length > 2).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); if (!ws.length) return <>{text}</>; return <>{text.split(new RegExp(`(${ws.join('|')})`, 'i')).map((x, i) => (i % 2 ? <mark key={i} className="bg-amber-wash text-ink">{x}</mark> : x))}</> }
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; d?: string }> }) {
  const { q = '', d = '' } = await searchParams; const { supabase } = await requireUser(); const [n, b] = await Promise.all([supabase.from('notes').select('lesson_id,anchor,body').limit(1000), supabase.from('bookmarks').select('ref,label,kind').limit(1000)])
  const mine: Doc[] = [...(must(n) as { lesson_id: string | null; anchor: string | null; body: string }[]).map((x) => ({ kind: 'Your note', title: x.body.slice(0, 80), text: x.body, href: x.lesson_id ? `/lessons/${x.lesson_id}#${x.anchor ?? ''}` : '/notes' })), ...(must(b) as { ref: string; label: string; kind: string }[]).map((x) => ({ kind: 'Your bookmark', title: x.label, text: x.label, href: x.kind === 'practical' ? `/labs/${x.ref}` : `/lessons/${x.ref}` }))]
  const hits = q.trim() ? search([...mine, ...index()].filter((x) => !d || !x.objective || x.objective[0] === d), q.slice(0, 200)) : []
  return <div className="max-w-3xl space-y-6"><h1>{q ? `Results for "${q}"` : 'Search'}</h1><form action="/search" className="flex flex-wrap items-end gap-3"><div className="min-w-60 flex-1"><label htmlFor="q">Search</label><input id="q" name="q" type="search" defaultValue={q} className="field mt-1" /></div><div><label htmlFor="d">Domain</label><select id="d" name="d" defaultValue={d} className="field mt-1"><option value="">All</option>{manifest.domains.map((x) => <option key={x.id} value={x.id[0]}>{x.id}</option>)}</select></div><button className="btn btn-main">Search</button></form>
    {q && !hits.length && <p>Nothing matches. Try a shorter word, or the acronym on its own.</p>}<ul className="divide-y divide-rule">{hits.map((h, i) => <li key={i} className="py-3.5"><p className="text-sm text-soft">{h.kind}{h.objective && `, objective ${h.objective}`}</p><Link href={h.href} className="font-bold"><Mark text={h.title} q={q} /></Link><p className="text-[0.95rem]"><Mark text={h.snippet} q={q} /></p></li>)}</ul></div>
}
