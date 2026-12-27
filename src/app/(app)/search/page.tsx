import Link from 'next/link'
import { search, type Doc } from '@/lib/engine/search'
import { manifest } from '@/lib/server/content'
import { index } from '@/lib/server/docs'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

export const metadata = { title: 'Search' }
const Mark = ({ text, q }: { text: string; q: string }) => { const ws = q.split(/\s+/).filter((w) => w.length > 2).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); if (!ws.length) return <>{text}</>; return <>{text.split(new RegExp(`(${ws.join('|')})`, 'i')).map((x, i) => (i % 2 ? <mark key={i} className="bg-amber-wash text-ink">{x}</mark> : x))}</> }
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; d?: string }> }) {
  const { q = '', d = '' } = await searchParams; const { supabase } = await requireUser(); const [n, b] = await Promise.all([supabase.from('notes').select('lesson_id,anchor,body').limit(1000), supabase.from('bookmarks').select('ref,label,kind').limit(1000)])
  const mine: Doc[] = [...(must(n) as { lesson_id: string | null; anchor: string | null; body: string }[]).map((x) => ({ kind: 'Your note', title: x.body.slice(0, 80), text: x.body, href: x.lesson_id ? `/lessons/${x.lesson_id}#${x.anchor ?? ''}` : '/notes' })), ...(must(b) as { ref: string; label: string; kind: string }[]).map((x) => ({ kind: 'Your bookmark', title: x.label, text: x.label, href: x.kind === 'practical' ? `/labs/${x.ref}` : `/lessons/${x.ref}` }))]
  const hits = q.trim() ? search([...mine, ...index()].filter((x) => !d || !x.objective || x.objective === d || x.objective[0] === d), q.slice(0, 200)) : []
  return <div className="max-w-3xl space-y-6"><h1>{q ? `Results for "${q}"` : 'Search'}</h1><form action="/search" className="flex flex-wrap items-end gap-3"><div className="min-w-60 flex-1"><label htmlFor="q">Search</label><input id="q" name="q" type="search" defaultValue={q} className="field mt-1" /></div><div><label htmlFor="d">Domain or objective</label><select id="d" name="d" defaultValue={d} className="field mt-1"><option value="">All</option>{manifest.domains.map((x) => <optgroup key={x.id} label={`${x.id} ${x.title}`}><option value={x.id[0]}>All of {x.id}</option>{x.objectives.map((o) => <option key={o.id} value={o.id}>{o.id}</option>)}</optgroup>)}</select></div><button className="btn btn-main">Search</button></form>
    {q && !hits.length && <p>Nothing matches. Try a shorter word, or the acronym on its own.</p>}<ul className="divide-y divide-rule">{hits.map((h, i) => <li key={i} className="py-3.5"><p className="text-sm text-soft">{h.kind}{h.objective && `, objective ${h.objective}`}</p><Link href={h.href} className="font-bold"><Mark text={h.title} q={q} /></Link><p className="text-[0.95rem]"><Mark text={h.snippet} q={q} /></p></li>)}</ul></div>
}
