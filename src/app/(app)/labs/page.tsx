import { LabList } from '@/components/lab-list'
import { PageHead } from '@/components/ui'
import { coverage, manifest, practicals } from '@/lib/server/content'
import { practicalAttempts } from '@/lib/server/progress'

export const metadata = { title: 'Labs and PBQs' }
export default async function Labs() {
  const at = await practicalAttempts(); const best = (id: string) => { const d = at.filter((a) => a.practical_id === id && a.status === 'submitted' && a.mode !== 'guided' && Number(a.points_possible)); return d.length ? Math.max(...d.map((a) => Math.round((100 * Number(a.points_earned)) / Number(a.points_possible)))) : null }
  const rows = [...practicals.filter((p) => p.kind === 'lab'), ...practicals.filter((p) => p.kind === 'pbq')].map((p) => ({ id: p.id, kind: p.kind, title: p.title, objective: p.objective, minutes: p.minutes, tasks: p.tasks.length, points: p.tasks.reduce((s, t) => s + t.points, 0), open: at.some((a) => a.practical_id === p.id && a.status === 'in_progress'), best: best(p.id) }))
  return <div className="space-y-7"><PageHead title="Labs and PBQs">Simulations with invented organizations and synthetic data. Labs are longer investigations. PBQs are shorter, exam-style tasks with partial credit, and they can also appear in the exam simulator. {coverage.objectives.every((o) => o.labs + o.pbqs) ? 'Every objective has at least one.' : `They cover ${coverage.objectives.filter((o) => o.labs + o.pbqs).length} of ${coverage.objectives.length} objectives so far.`}</PageHead><LabList rows={rows} domains={manifest.domains.map((d) => ({ id: d.id, title: d.title }))} /></div>
}
