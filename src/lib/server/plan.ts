import 'server-only'
import { cache } from 'react'
import { z } from 'zod'
import { addDays, daysBetween, makePlan, whatWouldFit, type PlanInput, type PlanSettings } from '@/lib/engine/plan'
import { domainOf, lessons, manifest, objectives, practicals } from './content'
import { lessonProgress, localDay, mastery, practicalAttempts, studySessions } from './progress'
import { requireUser } from './session'
import { must } from './supabase'

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d)
const known = new Set([...objectives.map((o) => o.id), ...manifest.domains.map((d) => d.id)])
export const PlanSchema = z.object({
  examDate: date, days: z.array(z.number().int().min(0).max(6)).min(1).max(7), minutes: z.number().int().min(20).max(480), start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  pace: z.enum(['thorough', 'steady', 'brisk']), focus: z.array(z.string().refine((o) => known.has(o))).max(28), off: z.array(date).max(400),
})
export type SavedPlan = { id: string; settings: PlanSettings; since: string }
export const savedPlan = cache(async (): Promise<SavedPlan | null> => {
  const { supabase, timeZone } = await requireUser(); const row = must(await supabase.from('study_plans').select('id,settings,created_at').order('updated_at', { ascending: false }).limit(1).maybeSingle()) as { id: string; settings: unknown; created_at: string } | null
  const s = PlanSchema.safeParse(row?.settings); return row && s.success ? { id: row.id, settings: s.data, since: localDay(row.created_at, timeZone) } : null
})
/** What is still to be done, from the saved progress. */
export const planInput = cache(async (): Promise<PlanInput> => {
  const { timeZone } = await requireUser(); const [lp, m, pr] = await Promise.all([lessonProgress(), mastery(), practicalAttempts()]); const row = new Map(lp.map((l) => [l.lesson_id, l]))
  const solved = new Set(pr.filter((p) => p.status === 'submitted' && p.mode !== 'guided' && Number(p.points_earned) >= 0.8 * Number(p.points_possible)).map((p) => p.practical_id))
  return {
    today: localDay(Date.now(), timeZone),
    lessons: lessons.filter((l) => !row.get(l.id)?.finished_at).map((l) => { const read = row.get(l.id)?.sections_read ?? []; const done = l.sections.filter((s) => read.includes(s.anchor)).length / Math.max(1, l.sections.length); return { id: l.id, title: l.title, objective: l.objective, minutes: Math.max(5, l.minutes * (1 - done)) } }),
    practicals: practicals.filter((p) => !solved.has(p.id)).map((p) => ({ id: p.id, title: p.title, objective: p.objective, minutes: p.minutes, kind: p.kind })),
    weak: objectives.map((o) => ({ objective: o.id, m: m.get(o.id)! })).filter(({ m: v }) => v.distinct >= 5 && (v.score < 0.65 || v.state === 'revision required')).map(({ objective, m: v }) => ({ objective, score: v.score })).sort((a, b) => a.score - b.score),
    weights: Object.fromEntries(manifest.domains.map((d) => [d.id, d.weightPercent])),
  }
})
export const currentPlan = cache(async () => {
  const saved = await savedPlan(); if (!saved) return null; const x = await planInput(); const past = saved.settings.examDate <= x.today
  // Focus may name whole domains. The engine works with objectives.
  const s = { ...saved.settings, focus: saved.settings.focus.flatMap((f) => (f.endsWith('.0') ? objectives.filter((o) => domainOf(o.id) === f).map((o) => o.id) : [f])) }
  const plan = makePlan(s, x); return { saved, settings: s, today: x.today, past, daysLeft: daysBetween(x.today, s.examDate), plan, enough: plan.fits || past ? null : whatWouldFit(s, x) }
})
/** Planned against studied minutes for the last days, counted from the day the plan was made. */
export async function lastDays(saved: SavedPlan, today: string, n = 7) {
  const { timeZone } = await requireUser(); const by = new Map<string, number>(); for (const s of await studySessions()) { const d = localDay(s.started_at, timeZone); by.set(d, (by.get(d) ?? 0) + s.seconds) }
  return Array.from({ length: n }, (_, i) => addDays(today, i - n)).filter((d) => d >= saved.since).map((d) => ({ date: d, planned: saved.settings.days.includes(new Date(`${d}T12:00:00Z`).getUTCDay()) && !saved.settings.off.includes(d) ? saved.settings.minutes : 0, done: Math.round((by.get(d) ?? 0) / 60) }))
}
