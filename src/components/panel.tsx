import Link from 'next/link'
import { coverage, manifest, topicById } from '@/lib/server/content'
import type { TopicMastery } from '@/lib/engine/mastery'

export const STATES = ['not started', 'introduced', 'learning', 'developing', 'proficient', 'mastered', 'revision required'] as const
export const Port = ({ s, title }: { s: string; title?: string }) => <span className="port" data-s={s} title={title} />
export const Legend = () => <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[0.9rem] text-soft">{STATES.map((s) => <li key={s} className="flex items-center gap-1.5"><Port s={s} />{s[0].toUpperCase() + s.slice(1)}</li>)}{coverage.totals.taught < coverage.totals.topics && <li className="flex items-center gap-1.5"><Port s="unwritten" />Lesson not written yet</li>}</ul>
export const State = ({ s }: { s: string }) => <span className="tag" data-t={s === 'revision required' ? 'amber' : undefined}><Port s={s} />{s[0].toUpperCase() + s.slice(1)}</span>
/** One port per official topic, wired in the order of the exam objectives. It lights up as the topics are learned, and it is dark in both themes, like the device. */
export function PatchPanel({ mastery }: { mastery: Map<string, TopicMastery> }) {
  const strongIn = (rows: { id: string }[]) => rows.filter((r) => ['proficient', 'mastered'].includes(mastery.get(r.id)!.state)).length; const all = coverage.objectives.reduce((n, o) => n + strongIn(o.rows), 0); let i = 0
  return <section aria-labelledby="pp" className="rack p-5 sm:p-7"><div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4"><div><h2 id="pp">All {manifest.counts.topics} exam topics</h2><p className="mt-0.5 text-soft">One port for each. <b className="num text-ink">{all}</b> are proficient or better.</p></div><Legend /></div>
    <div className="space-y-6">{manifest.domains.map((d) => <div key={d.id} className="grid gap-x-8 gap-y-2.5 border-t border-rule pt-4 lg:grid-cols-[13rem_1fr]"><div><p className="font-semibold leading-snug">{d.id} {d.title}</p><p className="num text-[0.9rem] text-soft">{d.weightPercent}% of the exam</p><p className="num text-[0.9rem] text-soft">{pct(mastery.get(d.id)?.score ?? 0)} mastery</p></div>
      <div className="flex flex-wrap gap-x-5 gap-y-4">{d.objectives.map((o) => { const c = coverage.objectives.find((x) => x.id === o.id)!; i++
        return <Link key={o.id} href={`/curriculum/${o.id}`} className="group -m-1.5 block rounded-lg p-1.5 no-underline transition-colors hover:bg-night-up hover:no-underline" aria-label={`Objective ${o.id}: ${strongIn(c.rows)} of ${c.topics} topics proficient or better${c.taught ? '' : ', lessons not written yet'}`}><span className="num mb-1.5 block text-[0.82rem] font-semibold text-soft group-hover:text-ink">{o.id}</span><span className="flex max-w-[8.95rem] flex-wrap gap-[3px]" aria-hidden style={{ '--i': i } as React.CSSProperties}>{c.rows.map((r) => { const s = r.lesson ? mastery.get(r.id)!.state : 'unwritten'; return <Port key={r.id} s={s} title={`${topicById.get(r.id)!.title}: ${s === 'unwritten' ? 'lesson not written yet' : s}`} /> })}</span></Link> })}</div></div>)}</div></section>
}
export const pct = (n: number) => `${Math.round(n * 100)}%`
export const mins = (s: number) => (!s ? '0 min' : s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`)
