import { Encyclopedia } from '@/components/acronyms'
import { acronymEntries, manifest, termNotes } from '@/lib/server/content'
import { requireUser } from '@/lib/server/session'
import { PageHead } from '@/components/ui'

export const metadata = { title: 'Acronyms' }
export default async function Acronyms() {
  await requireUser()
  const entries = new Map(acronymEntries.map((e) => [e.id, e])); const note = (a: string) => termNotes.find((t) => new RegExp(`\\(.*(?<![\\w-])${a.replace(/[+/&]/g, '\\$&')}(?![\\w-]).*\\)`).test(t.where))?.note
  return <div className="space-y-6"><PageHead title="Acronyms">All {manifest.acronyms.length} entries from the official list, in CompTIA&apos;s own wording. {entries.size === manifest.acronyms.length ? 'Each one has a full explanation.' : `${entries.size} have a full explanation so far.`} Where the official wording differs from the industry standard, the entry says so.</PageHead><Encyclopedia rows={manifest.acronyms.map((a) => ({ id: a.id, acronym: a.acronym, expansion: a.officialExpansion, page: a.pdfPage, note: note(a.acronym), entry: entries.get(a.id) }))} /></div>
}
