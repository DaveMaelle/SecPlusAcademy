import 'server-only'
import { gradePractical, gradeQuestion, type TaskResponse } from '@/lib/engine/grade'
import { practicalById, questionById } from './content'
import { requireUser } from './session'
import { all, must } from './supabase'

export type ExamRow = { id: string; mode: string; title: string; minutes: number | null; status: 'in_progress' | 'submitted'; started_at: string; expires_at: string | null; submitted_at: string | null; current_position: number; points_earned: number | null; points_possible: number | null; config: Record<string, unknown> }
export type ItemRow = { position: number; item_kind: 'question' | 'practical'; question_id: string | null; practical_id: string | null; choice_order: string[]; response: unknown; flagged: boolean; confidence: number | null; ms_spent: number; points_earned: number | null; points_possible: number }
export async function loadExam(id: string) {
  const { supabase } = await requireUser(); if (!/^[0-9a-f-]{36}$/.test(id)) return null
  const r = await supabase.from('exam_attempts').select('*').eq('id', id).maybeSingle(); const exam = must({ ...r, data: r.data ?? 0 }) as unknown as ExamRow | 0; if (!exam) return null
  const items = await all<ItemRow>((a, b) => supabase.from('exam_items').select('position,item_kind,question_id,practical_id,choice_order,response,flagged,confidence,ms_spent,points_earned,points_possible').eq('attempt_id', id).order('position').range(a, b)); return { exam, items }
}
export const isExpired = (e: ExamRow) => !!e.expires_at && Date.now() > Date.parse(e.expires_at)
/** Grades from the stored responses and submits in one transaction. Calling it twice is harmless. */
export async function gradeAndFinalize(id: string, items: ItemRow[]) {
  const { supabase } = await requireUser()
  const results = items.map((i) => {
    if (i.item_kind === 'question') { const q = questionById.get(i.question_id!); return { position: i.position, points: q && Array.isArray(i.response) && gradeQuestion(q, i.response as string[]) ? Number(i.points_possible) : 0 } }
    const p = practicalById.get(i.practical_id!); const g = p && gradePractical(p.tasks, (i.response ?? {}) as Record<string, TaskResponse>); return { position: i.position, points: g ? Math.round((g.earned / g.possible) * Number(i.points_possible) * 100) / 100 : 0 }
  })
  must(await supabase.rpc('finalize_exam', { p_attempt: id, p_results: results }))
}
