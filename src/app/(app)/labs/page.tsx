import Link from 'next/link'
import { coverage, practicals } from '@/lib/server/content'
import { practicalAttempts } from '@/lib/server/progress'

export const metadata = { title: 'Labs and PBQs' }
export default async function Labs() {
  const at = await practicalAttempts(); const best = (id: string) => { const d = at.filter((a) => a.practical_id === id && a.status === 'submitted' && a.mode !== 'guided'); return d.length ? Math.max(...d.map((a) => Math.round((100 * Number(a.points_earned)) / Number(a.points_possible)))) : null }
  const group = ({ kind, title, lead }: { kind: 'lab' | 'pbq'; title: string; lead: string }) => <section><h2>{title}</h2><p className="mt-1 max-w-prose text-soft">{lead}</p><ul className="mt-3 divide-y divide-rule border-y border-rule">{practicals.filter((p) => p.kind === kind).map((p) => { const open = at.find((a) => a.practical_id === p.id && a.status === 'in_progress'); const b = best(p.id); return <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-6 py-3.5"><div><Link href={`/labs/${p.id}`} className="font-bold">{p.title}</Link><p className="text-soft">Objective {p.objective}. About {p.minutes} minutes. {p.tasks.length} tasks, {p.tasks.reduce((s, t) => s + t.points, 0)} points.</p></div><span className="text-soft">{open ? 'In progress' : b === null ? 'Not attempted' : `Best ${b}%`}</span></li> })}</ul></section>
  return <div className="max-w-3xl space-y-10"><div><h1>Labs and PBQs</h1><p className="mt-2 max-w-prose text-soft">These are simulations with invented organizations and synthetic data. They are written for {coverage.objectives.filter((o) => o.labs + o.pbqs).map((o) => o.id).join(' and ')} so far.</p></div>{group({ kind: 'lab', title: 'Laboratories', lead: 'Longer investigations. Choose guided, independent or assessment mode.' })}{group({ kind: 'pbq', title: 'Performance-based questions', lead: 'Shorter, exam-style tasks with partial credit. They can also appear in the exam simulator.' })}</div>
}
