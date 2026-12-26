'use server'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { gradePractical, type TaskResponse } from '@/lib/engine/grade'
import { practicalById } from '@/lib/server/content'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

export async function startPractical(id: string, mode: string) {
  const { supabase } = await requireUser(); const p = practicalById.get(id); const m = z.enum(['guided', 'independent', 'assessment']).parse(mode); if (!p) throw new Error('Unknown exercise')
  const row = must(await supabase.from('practical_attempts').insert({ practical_id: id, content_hash: p.hash, mode: m }).select('id').single()); redirect(`/labs/${id}?attempt=${row.id}`)
}
const Responses = z.record(z.string(), z.unknown())
export async function savePractical(attempt: string, responses: Record<string, unknown>): Promise<boolean> {
  const { supabase } = await requireUser(); const r = await supabase.from('practical_attempts').update({ responses: Responses.parse(responses), updated_at: new Date().toISOString() }).eq('id', z.uuid().parse(attempt)).eq('status', 'in_progress'); return !r.error
}
/** Hints are counted here, not in the browser, because they reduce what an attempt says about mastery. */
export async function takeHint(attempt: string, task: string): Promise<string> {
  const { supabase } = await requireUser(); const a = must(await supabase.from('practical_attempts').select('practical_id,mode,status,hints_used').eq('id', z.uuid().parse(attempt)).single())
  if (a.mode === 'assessment' || a.status !== 'in_progress') throw new Error('Hints are not available'); const t = practicalById.get(a.practical_id)?.tasks.find((x) => x.id === task); if (!t) throw new Error('Unknown task')
  await supabase.from('practical_attempts').update({ hints_used: a.hints_used + 1 }).eq('id', attempt); return t.hint
}
export async function submitPractical(attempt: string, responses: Record<string, unknown>) {
  const { supabase } = await requireUser(); const a = must(await supabase.from('practical_attempts').select('practical_id,status').eq('id', z.uuid().parse(attempt)).single()); const p = practicalById.get(a.practical_id)!
  if (a.status === 'in_progress') { const r = Responses.parse(responses) as Record<string, TaskResponse>; const g = gradePractical(p.tasks, r)
    must({ ...(await supabase.from('practical_attempts').update({ responses: r, results: g.results, points_earned: g.earned, points_possible: g.possible, status: 'submitted', submitted_at: new Date().toISOString() }).eq('id', attempt).eq('status', 'in_progress')), data: true }) }
  redirect(`/labs/${p.id}?attempt=${attempt}`)
}
