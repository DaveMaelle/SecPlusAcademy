import { notFound, redirect } from 'next/navigation'
import { StudyClock } from '@/components/clock'
import { Evidence } from '@/components/evidence'
import { ExamRunner, type RunnerItem } from '@/components/exam-runner'
import { Prose } from '@/components/markdown'
import { practicalById, publicQuestion, publicTasks, questionById } from '@/lib/server/content'
import { gradeAndFinalize, isExpired, loadExam } from '@/lib/server/exam'

export const metadata = { title: 'Exam' }
export default async function Exam({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const e = await loadExam(id); if (!e) notFound()
  if (e.exam.status === 'in_progress' && isExpired(e.exam)) await gradeAndFinalize(id, e.items); if (e.exam.status === 'submitted' || isExpired(e.exam)) redirect(`/exams/${id}/report`)
  const items = e.items.flatMap((i): RunnerItem[] => { const base = { position: i.position, response: i.response, flagged: i.flagged, confidence: i.confidence, ms: i.ms_spent }
    if (i.item_kind === 'question') { const q = questionById.get(i.question_id!); if (!q) return []; const p = publicQuestion(q, i.choice_order); return [{ ...base, kind: 'question' as const, q: { ...p, hint: '', scenario: p.scenario && <Prose>{p.scenario}</Prose> } }] } // no hints during an exam
    const p = practicalById.get(i.practical_id!); return p ? [{ ...base, kind: 'practical' as const, title: p.title, evidence: <Evidence p={p} />, tasks: publicTasks(p, 'assessment', `${id}/${i.position}`) }] : [] })
  // The remaining time comes from the server clock, never from the visitor's device.
  return <><StudyClock activity="exam" refId={id} /><ExamRunner id={id} title={e.exam.title} items={items} start={e.exam.current_position} msLeft={e.exam.expires_at ? Math.max(0, Date.parse(e.exam.expires_at) - Date.now()) : null} /></>
}
