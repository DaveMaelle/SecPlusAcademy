import { CurriculumList } from '@/components/curriculum-list'
import { State } from '@/components/panel'
import { PageHead } from '@/components/ui'
import { coverage, lessons, manifest } from '@/lib/server/content'
import { lessonProgress, mastery } from '@/lib/server/progress'

export const metadata = { title: 'Curriculum' }
export default async function Curriculum() {
  const [m, lp] = await Promise.all([mastery(), lessonProgress()]); const done = new Set(lp.filter((l) => l.finished_at).map((l) => l.lesson_id)); const begun = new Set(lp.map((l) => l.lesson_id))
  return <div className="space-y-7"><PageHead title="Curriculum">Every objective in {manifest.source.title}, version {manifest.source.version}, in the official order.</PageHead>
    <CurriculumList domains={manifest.domains.map((d) => ({ id: d.id, title: d.title, weight: d.weightPercent, score: m.get(d.id)?.score ?? 0, objectives: d.objectives.map((o) => ({ id: o.id, title: o.title, topics: coverage.objectives.find((x) => x.id === o.id)!.topics, state: <State s={m.get(o.id)!.state} />, lessons: lessons.filter((l) => l.objective === o.id).map((l) => ({ id: l.id, title: l.title, minutes: l.minutes, state: done.has(l.id) ? 'done' as const : begun.has(l.id) ? 'open' as const : 'new' as const })) })) }))} /></div>
}
