import { Encyclopedia } from '@/components/acronyms'
import { acronymEntries, manifest, termNotes } from '@/lib/server/content'
import { requireUser } from '@/lib/server/session'

export const metadata = { title: 'Acronyms' }
export default async function Acronyms() {
  await requireUser()
  const entries = new Map(acronymEntries.map((e) => [e.id, e])); const note = (a: string) => termNotes.find((t) => new RegExp(`\\(.*(?<![\\w-])${a.replace(/[+/&]/g, '\\$&')}(?![\\w-]).*\\)`).test(t.where))?.note
  return <div><h1>Acronyms</h1><p className="mb-6 mt-2 max-w-prose text-soft">All {manifest.acronyms.length} entries from the official list, in CompTIA&apos;s own wording. {entries.size === manifest.acronyms.length ? 'Each one has a full explanation.' : `${entries.size} have a full explanation so far.`} Where the official wording differs from the industry standard, the entry says so.</p><Encyclopedia rows={manifest.acronyms.map((a) => ({ id: a.id, acronym: a.acronym, expansion: a.officialExpansion, page: a.pdfPage, note: note(a.acronym), entry: entries.get(a.id) }))} /></div>
}
