import Link from 'next/link'
import { StudyClock } from '@/components/clock'
import { CardRunner, OwnCards, type Card, type Own } from '@/components/cards'
import { Prose } from '@/components/markdown'
import { PageHead } from '@/components/ui'
import { preview, type CardState } from '@/lib/engine/schedule'
import { flashcards, objectives } from '@/lib/server/content'
import { schedules } from '@/lib/server/progress'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

export const metadata = { title: 'Flashcards' }
const NEW_PER_SESSION = 15
export default async function Flashcards({ searchParams }: { searchParams: Promise<{ objective?: string }> }) {
  const { objective } = await searchParams; const { supabase } = await requireUser(); const [s, ownRows] = await Promise.all([schedules(), supabase.from('user_flashcards').select('id,front,back,tags,objective_id').order('created_at', { ascending: false }).limit(1000)]); const own = must(ownRows) as Own[]; const now = new Date(); const by = new Map(s.map((x) => [x.card_key, x]))
  const all = [...flashcards.map((c) => ({ key: `c:${c.id}`, front: c.front, back: c.back, objective: c.objective as string | null })), ...own.map((c) => ({ key: `u:${c.id}`, front: c.front, back: c.back, objective: c.objective_id }))].filter((c) => !objective || c.objective === objective)
  // Overdue first; among those, cards you have forgotten most often come first. New cards fill in afterwards.
  const due = all.filter((c) => { const x = by.get(c.key); return x && !x.suspended && Date.parse(x.due_at) <= +now }).sort((a, b) => by.get(b.key)!.lapses - by.get(a.key)!.lapses || Date.parse(by.get(a.key)!.due_at) - Date.parse(by.get(b.key)!.due_at)); const fresh = all.filter((c) => !by.has(c.key)); const queue = [...due, ...[...fresh.filter((c) => c.key[0] === 'u'), ...fresh.filter((c) => c.key[0] === 'c')].slice(0, NEW_PER_SESSION)]
  const cards: Card[] = queue.map((c) => ({ key: c.key, objective: c.objective, reps: by.get(c.key)?.reps ?? 0, next: preview((by.get(c.key)?.state as CardState) ?? null, now), front: c.key[0] === 'c' ? <Prose>{c.front}</Prose> : <p className="whitespace-pre-wrap">{c.front}</p>, back: c.key[0] === 'c' ? <Prose>{c.back}</Prose> : <p className="whitespace-pre-wrap">{c.back}</p> }))
  return <div className="space-y-9"><StudyClock activity="flashcards" /><PageHead title="Flashcards">{due.length} due, {fresh.length} new{objective ? ` for objective ${objective}` : ''}. Up to {NEW_PER_SESSION} new cards are added per session. {objective && <Link href="/flashcards">Show all objectives</Link>}</PageHead>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]"><CardRunner key={queue.map((c) => c.key + (by.get(c.key)?.reps ?? 0)).join()} cards={cards} now={+now} />
      <aside className="space-y-6" aria-label="About your cards"><section className="panel"><h2>Your deck</h2><dl className="num mt-3 space-y-2">{([['Due now', due.length], ['Not seen yet', fresh.length], ['Learning', all.length - fresh.length], ['Your own', own.length]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-soft">{k}</dt><dd className="font-bold">{v.toLocaleString('en-US')}</dd></div>)}</dl><p className="mt-4 border-t border-rule pt-4 text-sm text-soft">Dates are calculated with FSRS-6, aiming for you to remember 9 in 10.</p></section>
        <form action="/flashcards" className="panel space-y-3"><label className="block">Only one objective<select name="objective" defaultValue={objective ?? ''} className="field mt-1.5 font-normal"><option value="">All objectives</option>{objectives.map((o) => <option key={o.id} value={o.id}>{o.id} {o.title}</option>)}</select></label><button className="btn btn-small">Show these cards</button></form></aside></div>
    <OwnCards cards={own} objectives={objectives.map((o) => o.id)} suspended={s.filter((x) => x.suspended).map((x) => ({ key: x.card_key, label: all.find((c) => c.key === x.card_key)?.front ?? x.card_key }))} /></div>
}
