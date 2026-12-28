import Link from 'next/link'
import { DeleteButton } from '@/components/delete-button'
import { lessonById, practicalById } from '@/lib/server/content'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'
import { Empty, Objective, PageHead } from '@/components/ui'

export const metadata = { title: 'Bookmarks' }
export default async function Bookmarks() {
  const { supabase } = await requireUser(); const rows = must(await supabase.from('bookmarks').select('id,kind,ref,anchor,label').order('created_at', { ascending: false }).limit(1000)) as { id: string; kind: string; ref: string; anchor: string; label: string }[]
  return <div className="space-y-6"><PageHead title="Bookmarks" />{!rows.length && <Empty title="No bookmarks yet">Bookmark a lesson and it will be listed here. <Link href="/curriculum" className="underline">Open the curriculum</Link></Empty>}{rows.length > 0 && <ul className="list">{rows.map((b) => { const o = (b.kind === 'practical' ? practicalById.get(b.ref) : lessonById.get(b.ref))?.objective; return <li key={b.id} className="flex items-center justify-between gap-4 py-3.5"><span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">{o && <Objective o={o} />}<Link className="font-semibold" href={`${b.kind === 'practical' ? '/labs' : '/lessons'}/${b.ref}${b.anchor ? `#${b.anchor}` : ''}`}>{b.label}</Link></span><DeleteButton table="bookmarks" id={b.id} label={`Remove bookmark: ${b.label}`} /></li> })}</ul>}</div>
}
