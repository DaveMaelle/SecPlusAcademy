import Link from 'next/link'
import { coverage, lessons, manifest } from '@/lib/server/content'
import { lessonProgress, mastery } from '@/lib/server/progress'
import { Port } from '@/components/panel'

export const metadata = { title: 'Curriculum' }
export default async function Curriculum() {
  const [m, lp] = await Promise.all([mastery(), lessonProgress()]); const done = new Set(lp.filter((l) => l.finished_at).map((l) => l.lesson_id)); const begun = new Set(lp.map((l) => l.lesson_id))
  return <div className="max-w-4xl space-y-10"><div><h1>Curriculum</h1><p className="mt-2 max-w-prose text-soft">Every objective in {manifest.source.title}, version {manifest.source.version}, in the official order.</p></div>
    {manifest.domains.map((d) => <section key={d.id} aria-labelledby={`d${d.id}`}><h2 id={`d${d.id}`} className="border-b-2 border-ink pb-2">{d.id} {d.title} <span className="font-normal text-soft">{d.weightPercent}%</span></h2>
      <ul className="divide-y divide-rule">{d.objectives.map((o) => { const c = coverage.objectives.find((x) => x.id === o.id)!; const ls = lessons.filter((l) => l.objective === o.id)
        return <li key={o.id} className="py-4"><div className="flex items-start justify-between gap-4"><Link href={`/curriculum/${o.id}`} className="font-bold leading-snug">{o.id} {o.title}</Link>{ls.length > 0 && <span className="flex shrink-0 items-center gap-2 text-sm text-soft"><Port s={m.get(o.id)!.state} />{m.get(o.id)!.state}</span>}</div>
          {ls.length ? <ul className="mt-2 space-y-1">{ls.map((l) => <li key={l.id} className="flex justify-between gap-4 pl-4"><Link href={`/lessons/${l.id}`}>{l.title}</Link><span className="shrink-0 text-sm text-soft">{done.has(l.id) ? 'Finished' : begun.has(l.id) ? 'In progress' : `${l.minutes} min`}</span></li>)}</ul> : <p className="mt-1 text-sm text-soft">{c.topics} topics. Lessons not written yet.</p>}</li> })}</ul></section>)}</div>
}
