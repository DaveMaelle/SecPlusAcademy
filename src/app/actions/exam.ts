'use server'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { blueprintGaps, pickBlueprint, pickFresh, pickWeak, shuffle, spread, type Candidate } from '@/lib/engine/select'
import { candidates, coverage, manifest, practicals, questionById, release } from '@/lib/server/content'
import { gradeAndFinalize, isExpired, loadExam } from '@/lib/server/exam'
import { history, mastery } from '@/lib/server/progress'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'
import { STYLES } from '@/lib/content/schema'
import { MODE_TITLES } from '@/lib/modes'
import type { FormState } from './auth'

const Config = z.object({
  mode: z.enum(['certification', 'challenge', 'domain', 'objective', 'custom', 'weak', 'fresh', 'marathon', 'pbq']), count: z.coerce.number().int().min(0).max(200), minutes: z.coerce.number().int().min(0).max(600), pbqs: z.coerce.number().int().min(0).max(10).default(0),
  objectives: z.array(z.string()).default([]), difficulties: z.array(z.coerce.number().int().min(1).max(4)).default([]), seen: z.enum(['any', 'unseen']).default('any'),
  topics: z.array(z.string().max(200)).max(200).default([]), styles: z.array(z.enum(STYLES)).default([]),
}).refine((c) => c.count > 0 || c.pbqs > 0)
const PBQ_POINTS = 3
export async function startExam(_: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireUser()
  const parsed = Config.safeParse({ ...Object.fromEntries(f), objectives: f.getAll('objectives'), difficulties: f.getAll('difficulties'), topics: f.getAll('topics'), styles: f.getAll('styles') }); if (!parsed.success) return { error: 'Check the number of questions and the time limit.' }
  const c = parsed.data; const [h, m] = await Promise.all([history(), mastery()]); const rng = Math.random
  const scope = new Set(c.objectives.flatMap((o) => (o.endsWith('.0') ? manifest.domains.find((d) => d.id === o)?.objectives.map((x) => x.id) ?? [] : [o])))
  let pool: Candidate[] = candidates.filter((q) => (!scope.size || scope.has(q.objective)) && (!c.difficulties.length || c.difficulties.includes(q.difficulty)) && (c.seen === 'any' || !h.has(q.id)) && (!c.styles.length || c.styles.includes(q.style as never)) && (!c.topics.length || q.topics.some((t) => c.topics.some((x) => t === x || t.startsWith(`${x}/`)))))
  if (c.mode === 'challenge') pool = pool.filter((q) => q.difficulty >= 3)
  let picked: Candidate[] | null
  if (c.mode === 'certification') {
    const weights = Object.fromEntries(manifest.domains.map((d) => [d.id, d.weightPercent]))
    picked = blueprintGaps(coverage.objectives.map((o) => ({ id: o.id, domain: `${o.id[0]}.0`, questions: o.questions })), 90, weights).ready ? pickBlueprint(pool, c.count - c.pbqs, weights, h, rng) : null
  }
  else if (c.mode === 'weak') picked = pickWeak(pool, c.count, h, new Map([...m].map(([k, v]) => [k, v.score])), Date.now(), rng)
  else picked = shuffle(pickFresh(pool, c.count, h, rng), rng)
  if (!picked) return { error: 'The question bank does not cover every objective yet, so a simulation cannot be built honestly. Choose another mode.' }
  if (!picked.length && c.count) return { error: 'No questions match these choices. Widen the selection.' }
  const labs = spread(practicals.filter((p) => p.kind === 'pbq' && (!scope.size || scope.has(p.objective)) && (!c.topics.length || p.topics.some((t) => c.topics.some((x) => t === x || t.startsWith(`${x}/`))))), c.pbqs, rng)
  const items = [...labs.map((p) => ({ item_kind: 'practical', practical_id: p.id, question_id: null, content_hash: p.hash, choice_order: [], points_possible: PBQ_POINTS })),
    ...picked.map((q) => { const full = questionById.get(q.id)!; return { item_kind: 'question', question_id: q.id, practical_id: null, content_hash: full.hash, choice_order: shuffle(full.choices.map((x) => x.id), rng), points_possible: 1 } })].map((i, n) => ({ position: n + 1, ...i }))
  const id = must(await supabase.rpc('start_exam', { p_mode: c.mode, p_title: MODE_TITLES[c.mode], p_minutes: c.minutes || null, p_config: c, p_content_hash: release.hash, p_items: items })) as string
  redirect(`/exams/${id}`)
}
const Save = z.object({ exam: z.uuid(), position: z.number().int().min(1), response: z.union([z.array(z.string().max(40)).max(10), z.record(z.string(), z.unknown())]).nullable(), flagged: z.boolean(), confidence: z.number().int().min(1).max(3).nullable(), ms: z.number().int().min(0).max(36_000_000) })
export async function saveItem(input: z.infer<typeof Save>): Promise<{ ok: true } | { ok: false; reason: 'closed' | 'retry' }> {
  const { supabase } = await requireUser(); const s = Save.parse(input)
  const r = await supabase.from('exam_items').update({ response: s.response, flagged: s.flagged, confidence: s.confidence, ms_spent: s.ms, answered_at: new Date().toISOString() }).match({ attempt_id: s.exam, position: s.position })
  if (r.error) return { ok: false, reason: r.error.code === 'P0001' ? 'closed' : 'retry' }
  await supabase.from('exam_attempts').update({ current_position: s.position }).eq('id', s.exam); return { ok: true }
}
export async function submitExam(id: string) {
  const e = await loadExam(z.uuid().parse(id)); if (!e) redirect('/exams'); if (e.exam.status === 'in_progress') await gradeAndFinalize(id, e.items); redirect(`/exams/${id}/report`)
}
export async function closeExpired() {
  const { supabase } = await requireUser(); const open = must(await supabase.from('exam_attempts').select('id').eq('status', 'in_progress').lt('expires_at', new Date().toISOString())) as { id: string }[]
  for (const { id } of open) { const e = await loadExam(id); if (e && isExpired(e.exam)) await gradeAndFinalize(id, e.items) }
}
