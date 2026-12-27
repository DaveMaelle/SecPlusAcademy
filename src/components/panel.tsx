import Link from 'next/link'
import { coverage, manifest, topicById } from '@/lib/server/content'
import type { TopicMastery } from '@/lib/engine/mastery'

export const STATES = ['not started', 'introduced', 'learning', 'developing', 'proficient', 'mastered', 'revision required'] as const
export const Port = ({ s, title }: { s: string; title?: string }) => <span className="port" data-s={s} title={title} />
export const Legend = () => <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-soft">{STATES.map((s) => <li key={s} className="flex items-center gap-1.5"><Port s={s} />{s[0].toUpperCase() + s.slice(1)}</li>)}{coverage.totals.taught < coverage.totals.topics && <li className="flex items-center gap-1.5"><Port s="unwritten" />Lesson not written yet</li>}</ul>
/** One port per official topic, wired in the order of the exam objectives. */
export function PatchPanel({ mastery }: { mastery: Map<string, TopicMastery> }) {
  return <section aria-labelledby="pp" className="panel"><div className="mb-4 flex flex-wrap items-baseline justify-between gap-2"><h2 id="pp">All {manifest.counts.topics} exam topics</h2><Legend /></div>
    <div className="space-y-5">{manifest.domains.map((d) => <div key={d.id} className="grid gap-x-6 gap-y-2 md:grid-cols-[13rem_1fr]"><div><p className="font-bold leading-snug">{d.id} {d.title}</p><p className="text-sm text-soft">{d.weightPercent}% of the exam</p></div>
      <div className="flex flex-wrap gap-x-5 gap-y-3">{d.objectives.map((o) => { const c = coverage.objectives.find((x) => x.id === o.id)!; const strong = c.rows.filter((r) => ['proficient', 'mastered'].includes(mastery.get(r.id)!.state)).length
        return <Link key={o.id} href={`/curriculum/${o.id}`} className="group block no-underline" aria-label={`Objective ${o.id}: ${strong} of ${c.topics} topics proficient or better${c.taught ? '' : ', lessons not written yet'}`}><span className="num mb-1 block text-xs font-bold text-soft group-hover:text-link group-hover:underline">{o.id}</span><span className="flex max-w-[9.6rem] flex-wrap gap-[3px]" aria-hidden>{c.rows.map((r) => { const s = r.lesson ? mastery.get(r.id)!.state : 'unwritten'; return <Port key={r.id} s={s} title={`${topicById.get(r.id)!.title}: ${s === 'unwritten' ? 'lesson not written yet' : s}`} /> })}</span></Link> })}</div></div>)}</div></section>
}
export const Bar = ({ value, label }: { value: number; label: string }) => <div role="img" aria-label={`${label}: ${Math.round(value * 100)}%`} className="h-2.5 w-full rounded-sm bg-wash"><div className="h-full rounded-sm bg-[var(--m4)]" style={{ width: `${Math.round(value * 100)}%` }} /></div>
export const pct = (n: number) => `${Math.round(n * 100)}%`
export const mins = (s: number) => (s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`)
