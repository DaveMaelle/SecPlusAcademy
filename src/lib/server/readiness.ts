import 'server-only'
import { cache } from 'react'
import { readiness } from '@/lib/engine/readiness'
import { domainOf, lessonById, lessons, manifest, misconceptions, objectives, practicalById, questionById, topics } from './content'
import { attempts, examPracticals, lessonProgress, mastery, practicalAttempts } from './progress'
import { requireUser } from './session'
import { all } from './supabase'

type Exam = { id: string; title: string; minutes: number | null; submitted_at: string; points_earned: number; points_possible: number; config: { count?: number } | null }
type Teach = { lesson_id: string; prompt_id: string; checklist: Record<string, boolean> }
export const currentReadiness = cache(async () => {
  const { supabase } = await requireUser()
  const [at, lp, m, pr, ex, exams, teach] = await Promise.all([attempts(), lessonProgress(), mastery(), practicalAttempts(), examPracticals(),
    all<Exam>((a, b) => supabase.from('exam_attempts').select('id,title,minutes,submitted_at,points_earned,points_possible,config').eq('status', 'submitted').order('submitted_at').order('id').range(a, b)),
    all<Teach>((a, b) => supabase.from('teach_backs').select('lesson_id,prompt_id,checklist').order('created_at').order('id').range(a, b))])
  const finished = new Set(lp.filter((l) => l.finished_at).map((l) => l.lesson_id)); const questionsIn = (e: Exam) => Number(e.config?.count ?? 0)
  // An explanation counts when every point of the lesson's current checklist was ticked.
  const explained = new Set(teach.filter((t) => { const l = lessonById.get(t.lesson_id); const c = l?.checks.find((k) => k.type === 'teach' && k.id === t.prompt_id); return c?.type === 'teach' && c.checklist.every((p) => t.checklist[p]) }).map((t) => lessonById.get(t.lesson_id)!.objective))
  return readiness({
    objectives: objectives.map((o) => { const ls = lessons.filter((l) => l.objective === o.id); return { id: o.id, lessons: ls.length, finished: ls.filter((l) => finished.has(l.id)).length } }),
    topics: { total: topics.length, seen: topics.filter((t) => m.get(t.id)!.state !== 'not started').length },
    // A right answer after a hint is not an independent one.
    answers: at.flatMap((a) => { const q = questionById.get(a.question_id); return q ? [{ question: q.id, domain: domainOf(q.objective), difficulty: q.difficulty, correct: a.is_correct && !a.hint_used, confidence: a.confidence, at: Date.parse(a.answered_at), exam: a.exam_attempt_id, misconception: q.misconception }] : [] }),
    exams: exams.map((e) => ({ id: e.id, title: e.title, questions: questionsIn(e), minutes: e.minutes, share: Number(e.points_possible) ? Number(e.points_earned) / Number(e.points_possible) : 0, at: Date.parse(e.submitted_at) })),
    practicals: [...pr.filter((p) => p.status === 'submitted' && p.mode !== 'guided' && p.points_possible).map((p) => ({ id: p.practical_id, kind: practicalById.get(p.practical_id)?.kind ?? '', share: Number(p.points_earned) / Number(p.points_possible), hints: p.hints_used, at: Date.parse(p.submitted_at!) })),
      ...ex.map((e) => ({ id: e.practical_id, kind: practicalById.get(e.practical_id)?.kind ?? '', share: Number(e.points_earned) / Number(e.points_possible), hints: 0, at: Date.parse(e.answered_at!) }))],
    explained: explained.size, domains: manifest.domains.map((d) => d.id), misconceptions: Object.fromEntries(misconceptions.map((k) => [k.id, k.label])), now: Date.now(),
  })
})
