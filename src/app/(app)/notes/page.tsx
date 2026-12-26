import Link from 'next/link'
import { DeleteButton } from '@/components/delete-button'
import { lessonById } from '@/lib/server/content'
import { localDay } from '@/lib/server/progress'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

export const metadata = { title: 'Notes' }
export default async function Notes() {
  const { supabase, timeZone } = await requireUser(); const rows = must(await supabase.from('notes').select('id,lesson_id,anchor,body,updated_at').order('updated_at', { ascending: false }).limit(1000)) as { id: string; lesson_id: string | null; anchor: string | null; body: string; updated_at: string }[]
  return <div className="max-w-3xl space-y-6"><h1>Notes</h1>{!rows.length && <p className="text-soft">Write a note beside any lesson and it will be listed here. <Link href="/curriculum">Open the curriculum</Link></p>}<ul className="divide-y divide-rule">{rows.map((n) => { const l = n.lesson_id ? lessonById.get(n.lesson_id) : null; return <li key={n.id} className="flex items-start justify-between gap-4 py-4"><div><p className="whitespace-pre-wrap">{n.body}</p><p className="mt-1 text-sm text-soft">{l && <Link href={`/lessons/${l.id}${n.anchor ? `#${n.anchor}` : ''}`}>{l.title}</Link>}{l && ', '}{localDay(n.updated_at, timeZone)}</p></div><DeleteButton table="notes" id={n.id} label="Remove note" /></li> })}</ul></div>
}
