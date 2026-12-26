import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Crumbs } from '@/components/nav'
import { Port, pct } from '@/components/panel'
import { coverage, lessons, manifest, objectiveById, practicals } from '@/lib/server/content'
import { mastery } from '@/lib/server/progress'

export default async function Objective({ params }: { params: Promise<{ objective: string }> }) {
  const id = (await params).objective; const o = objectiveById.get(id); if (!o) notFound(); const c = coverage.objectives.find((x) => x.id === id)!; const m = await mastery(); const ls = lessons.filter((l) => l.objective === id); const ps = practicals.filter((p) => p.objective === id); const d = manifest.domains.find((x) => x.id === o.domain)!
  return <div className="max-w-4xl space-y-8"><div><Crumbs trail={[['Curriculum', '/curriculum'], [`${d.id} ${d.title}`, '/curriculum'], [id]]} /><h1>{id} {o.title}</h1><p className="mt-2 text-soft">Official objectives, PDF page {o.pdfPage}. {c.taught} of {c.topics} topics have a lesson.{c.questions > 0 && ` Your mastery: ${pct(m.get(id)!.score)}, ${m.get(id)!.state}.`}</p></div>
    {ls.length > 0 ? <><section><h2 className="mb-2">Lessons</h2><ol className="divide-y divide-rule border-y border-rule">{ls.map((l) => <li key={l.id} className="py-3"><Link href={`/lessons/${l.id}`} className="font-bold">{l.title}</Link><p className="text-soft">{l.minutes} minutes</p></li>)}</ol></section>
      <p className="flex flex-wrap gap-3"><Link className="btn btn-main" href={`/practice?objective=${id}`}>Practice {c.questions} questions</Link>{ps.map((p) => <Link key={p.id} className="btn" href={`/labs/${p.id}`}>{p.kind === 'lab' ? 'Lab' : 'PBQ'}: {p.title}</Link>)}</p></> : <p className="panel">No lessons for this objective yet. The topics below are the official scope that they will cover.</p>}
    <section><h2 className="mb-2">Official topics</h2><ul className="divide-y divide-rule">{c.rows.map((r) => <li key={r.id} className="flex items-center justify-between gap-4 py-2" style={{ paddingLeft: `${(r.depth - 1) * 1.4}rem` }}><span className="flex items-center gap-3"><Port s={r.lesson ? m.get(r.id)!.state : 'unwritten'} />{r.lesson ? <Link href={`/lessons/${r.lesson}#${r.anchor}`}>{r.title}</Link> : <span>{r.title}</span>}</span><span className="shrink-0 text-sm text-soft">{r.lesson ? m.get(r.id)!.state : 'not written'}</span></li>)}</ul></section></div>
}
