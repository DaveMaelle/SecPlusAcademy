import Link from 'next/link'
import { DeleteButton } from '@/components/delete-button'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

export const metadata = { title: 'Bookmarks' }
export default async function Bookmarks() {
  const { supabase } = await requireUser(); const rows = must(await supabase.from('bookmarks').select('id,kind,ref,anchor,label').order('created_at', { ascending: false }).limit(1000)) as { id: string; kind: string; ref: string; anchor: string; label: string }[]
  return <div className="max-w-3xl space-y-6"><h1>Bookmarks</h1>{!rows.length && <p className="text-soft">Bookmark a lesson and it will be listed here. <Link href="/curriculum">Open the curriculum</Link></p>}<ul className="divide-y divide-rule">{rows.map((b) => <li key={b.id} className="flex items-center justify-between gap-4 py-3"><Link href={`${b.kind === 'practical' ? '/labs' : '/lessons'}/${b.ref}${b.anchor ? `#${b.anchor}` : ''}`}>{b.label}</Link><DeleteButton table="bookmarks" id={b.id} label={`Remove bookmark: ${b.label}`} /></li>)}</ul></div>
}
