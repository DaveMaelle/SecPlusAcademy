import Link from 'next/link'
import { DeleteButton } from '@/components/delete-button'
import { lessonById } from '@/lib/server/content'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'
import { Empty, Objective, PageHead } from '@/components/ui'

export const metadata = { title: 'Notes' }
export default async function Notes() {
  const { supabase, timeZone } = await requireUser(); const rows = must(await supabase.from('notes').select('id,lesson_id,anchor,body,updated_at').order('updated_at', { ascending: false }).limit(1000)) as { id: string; lesson_id: string | null; anchor: string | null; body: string; updated_at: string }[]
  return <div className="space-y-6"><PageHead title="Notes">{rows.length ? `${rows.length} note${rows.length === 1 ? '' : 's'}, the newest first.` : undefined}</PageHead>{!rows.length && <Empty title="No notes yet">Write a note beside any lesson and it will be listed here. <Link href="/curriculum" className="underline">Open the curriculum</Link></Empty>}{rows.length > 0 && <ul className="list">{rows.map((n) => { const l = n.lesson_id ? lessonById.get(n.lesson_id) : null; return <li key={n.id} className="flex items-start justify-between gap-4 py-4"><div className="min-w-0"><p className="whitespace-pre-wrap wrap-anywhere">{n.body}</p><p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.925rem] text-soft">{l && <Objective o={l.objective} />}{l && <Link href={`/lessons/${l.id}${n.anchor ? `#${n.anchor}` : ''}`}>{l.title}</Link>}<span>{new Date(n.updated_at).toLocaleDateString('en-US', { timeZone, dateStyle: 'medium' })}</span></p></div><DeleteButton table="notes" id={n.id} label="Remove note" /></li> })}</ul>}</div>
}
