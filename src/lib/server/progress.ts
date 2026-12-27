import 'server-only'
import { cache } from 'react'
import { topicMastery, type Evidence, type TopicMastery } from '@/lib/engine/mastery'
import type { History } from '@/lib/engine/select'
import { flashcards, practicalById, questionById, topics } from './content'
import { requireUser } from './session'
import { all, must } from './supabase'

export type Attempt = { id: string; question_id: string; selected: string[]; is_correct: boolean; hint_used: boolean; confidence: number | null; ms_spent: number; answered_at: string; exam_attempt_id: string | null }
export const attempts = cache(async () => { const { supabase } = await requireUser(); return all<Attempt>((a, b) => supabase.from('question_attempts').select('id,question_id,selected,is_correct,hint_used,confidence,ms_spent,answered_at,exam_attempt_id').order('answered_at', { ascending: true }).order('id').range(a, b)) })
export type PracticalRow = { id: string; practical_id: string; mode: string; status: string; points_earned: number | null; points_possible: number | null; hints_used: number; started_at: string; submitted_at: string | null }
export const practicalAttempts = cache(async () => { const { supabase } = await requireUser(); return all<PracticalRow>((a, b) => supabase.from('practical_attempts').select('id,practical_id,mode,status,points_earned,points_possible,hints_used,started_at,submitted_at').order('started_at', { ascending: false }).order('id').range(a, b)) })
export type LessonRow = { lesson_id: string; sections_read: string[]; last_anchor: string | null; seconds: number; updated_at: string; finished_at: string | null }
export const lessonProgress = cache(async () => { const { supabase } = await requireUser(); return must(await supabase.from('lesson_progress').select('lesson_id,sections_read,last_anchor,seconds,updated_at,finished_at').order('updated_at', { ascending: false })) as LessonRow[] })
const examPracticals = cache(async () => { const { supabase } = await requireUser(); return all<{ practical_id: string; points_earned: number; points_possible: number; answered_at: string | null }>((a, b) => supabase.from('exam_items').select('practical_id,points_earned,points_possible,answered_at').eq('item_kind', 'practical').not('points_earned', 'is', null).not('answered_at', 'is', null).order('attempt_id').order('position').range(a, b)) })

export { examPracticals }
export const evidence = cache(async (): Promise<Evidence[]> => {
  const [qs, ps, es] = await Promise.all([attempts(), practicalAttempts(), examPracticals()]); const out: Evidence[] = []
  for (const a of qs) { const q = questionById.get(a.question_id); if (q) out.push({ key: q.id, topics: q.topics, difficulty: q.difficulty, credit: a.is_correct ? 1 : 0, confidence: a.confidence, at: Date.parse(a.answered_at) }) }
  // Guided mode gives the steps away, so it is practice and not evidence. Hints reduce the credit.
  for (const p of ps) { const d = practicalById.get(p.practical_id); if (d && p.status === 'submitted' && p.mode !== 'guided' && p.points_possible) out.push({ key: d.id, topics: d.topics, difficulty: d.difficulty, practical: true, credit: Math.max(0, Number(p.points_earned) / Number(p.points_possible) - p.hints_used * 0.1), confidence: null, at: Date.parse(p.submitted_at!) }) }
  for (const e of es) { const d = practicalById.get(e.practical_id); if (d) out.push({ key: d.id, topics: d.topics, difficulty: d.difficulty, practical: true, credit: Number(e.points_earned) / Number(e.points_possible), confidence: null, at: Date.parse(e.answered_at!) }) }
  return out
})
/** Mastery of every topic, plus every objective and domain, from the same formula. Evidence for a subtopic also counts toward its parents. */
export const mastery = cache(async () => {
  const [ev, lp] = await Promise.all([evidence(), lessonProgress()]); const now = Date.now(); const { lessonById } = await import('./content')
  const opened = new Set(lp.flatMap((l) => Object.keys(lessonById.get(l.lesson_id)?.topics ?? {}))); const by = new Map<string, Evidence[]>()
  const add = (k: string, e: Evidence) => { const l = by.get(k); if (!l) by.set(k, [e]); else if (l.at(-1) !== e) l.push(e) }
  const { topicById, domainOf } = await import('./content')
  for (const e of ev) { const keys = new Set<string>(); for (const id of e.topics) { const t = topicById.get(id); if (t) [id, ...t.parents, t.objective, domainOf(t.objective)].forEach((k) => keys.add(k)) } keys.forEach((k) => add(k, e)) }
  const out = new Map<string, TopicMastery>(); for (const t of topics) out.set(t.id, topicMastery(by.get(t.id) ?? [], opened.has(t.id), now))
  for (const k of new Set(topics.flatMap((t) => [t.objective, domainOf(t.objective)]))) out.set(k, topicMastery(by.get(k) ?? [], topics.some((t) => (t.objective === k || domainOf(t.objective) === k) && opened.has(t.id)), now))
  return out
})
export const history = cache(async () => {
  const h = new Map<string, History>()
  for (const a of await attempts()) { const p = h.get(a.question_id); const q = questionById.get(a.question_id); h.set(a.question_id, { lastAt: Date.parse(a.answered_at), lastCorrect: a.is_correct, wrong: (p?.wrong ?? 0) + (a.is_correct ? 0 : 1), seen: (p?.seen ?? 0) + 1, lowConfidence: a.confidence === 1, slow: !!q && a.ms_spent > q.seconds * 2000 }) }
  return h
})
export type Schedule = { card_key: string; due_at: string; state: Record<string, unknown>; reps: number; lapses: number; suspended: boolean }
export const schedules = cache(async () => { const { supabase } = await requireUser(); return all<Schedule>((a, b) => supabase.from('flashcard_schedules').select('card_key,due_at,state,reps,lapses,suspended').order('card_key').range(a, b)) })
export const cardsDue = cache(async () => { const s = await schedules(); const live = new Set(flashcards.map((c) => `c:${c.id}`)); const now = Date.now(); const seen = new Set(s.map((x) => x.card_key))
  return { due: s.filter((x) => !x.suspended && Date.parse(x.due_at) <= now && (x.card_key[0] === 'u' || live.has(x.card_key))).length, fresh: flashcards.filter((c) => !seen.has(`c:${c.id}`)).length } })
export type StudyRow = { activity: string; started_at: string; seconds: number }
export const studySessions = cache(async () => { const { supabase } = await requireUser(); return all<StudyRow>((a, b) => supabase.from('study_sessions').select('activity,started_at,seconds').order('started_at', { ascending: true }).order('id').range(a, b)) })
export const localDay = (iso: string | number, tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
/** Consecutive days with study, ending today or yesterday (so the streak survives until the day is over). */
export function streak(days: Set<string>, today: string) { let n = 0; const d = new Date(`${today}T12:00:00Z`); if (!days.has(today)) d.setUTCDate(d.getUTCDate() - 1); while (days.has(d.toISOString().slice(0, 10))) { n++; d.setUTCDate(d.getUTCDate() - 1) } return n }
