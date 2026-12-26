import Link from 'next/link'
import { StudyClock } from '@/components/clock'
import { CardRunner, OwnCards, type Card, type Own } from '@/components/cards'
import { Prose } from '@/components/markdown'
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
  return <div className="space-y-10"><StudyClock activity="flashcards" /><div><h1>Flashcards</h1><p className="mt-2 max-w-prose text-soft">{due.length} due, {fresh.length} new{objective ? ` for objective ${objective}` : ''}. Up to {NEW_PER_SESSION} new cards are added per session. Dates are calculated with FSRS-6, aiming for you to remember 9 in 10. {objective && <Link href="/flashcards">Show all objectives</Link>}</p></div>
    <CardRunner key={queue.map((c) => c.key + (by.get(c.key)?.reps ?? 0)).join()} cards={cards} now={+now} /><OwnCards cards={own} objectives={objectives.map((o) => o.id)} suspended={s.filter((x) => x.suspended).map((x) => ({ key: x.card_key, label: all.find((c) => c.key === x.card_key)?.front ?? x.card_key }))} /></div>
}
