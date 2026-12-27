'use server'
import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { QuizItem, Ref } from '@/lib/tutor/modes'
import { findParts, opening, partAt } from '@/lib/server/docs'
import { look, type Look } from '@/lib/server/look'
import { isOwner, requireUser, timedExamRunning } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'
import { Input } from '@/lib/server/tutor'

/** Another explanation from the checked content. Works without AI. */
export async function anotherLook(ref: Ref): Promise<Look | null> { await requireUser(); const r = Input.shape.ref.parse(ref); return !r || (await timedExamRunning()) ? null : look(r) }
export type Found = { title: string; objective: string; href: string; excerpt: string }
/** Looks through all lesson sections for the ones that fit a question in ordinary words. */
export async function findInCourse(text: string): Promise<Found[]> {
  await requireUser(); const q = z.string().trim().min(2).max(1000).parse(text); if (await timedExamRunning()) return []
  const per = new Map<string, number>(); const list = findParts(q, 12).filter((p) => { const n = (per.get(p.lesson.id) ?? 0) + 1; per.set(p.lesson.id, n); return n <= 2 }).slice(0, 5) // two places in a lesson are enough
  return list.map((p) => ({ title: `${p.lesson.title}: ${p.title}`, objective: p.lesson.objective, href: `/lessons/${p.lesson.id}#${p.anchor}`, excerpt: opening(p.text, 320) }))
}
export async function deleteConversation(id: string) { const { supabase } = await requireUser(); must({ ...(await supabase.from('tutor_conversations').delete().eq('id', z.uuid().parse(id))), data: true }); revalidatePath('/tutor') }
const s = z.string().max(4000)
const Quiz = z.object({ scenario: s, stem: s, choices: z.array(z.object({ text: s, correct: z.boolean(), why: s, tempting: s, when: s })).min(4).max(6), explanation: s, clues: z.array(s).max(10), misconception: z.string().max(120), section: z.number() })
/** Stores a question that the tutor wrote as a draft. It joins the question bank only after somebody has checked and published it in the editor. */
export async function keepQuestion(item: QuizItem, href: string): Promise<{ id?: string; error?: string }> {
  const { supabase } = await requireUser(); if (!(await isOwner())) return { error: 'Only the owner can keep questions.' }; const q = Quiz.parse(item); const p = partAt(z.string().max(300).parse(href).replace('/lessons/', '')); if (!p) return { error: 'The lesson section was not found.' }
  const id = `ai-${p.lesson.objective}-${randomBytes(4).toString('hex')}`; const topics = Object.entries(p.lesson.topics).filter(([, a]) => p.anchors.includes(a)).map(([t]) => t).slice(0, 3); const refs = p.lesson.references.slice(0, 3)
  const source = { id, topics: topics.length ? topics : Object.keys(p.lesson.topics).slice(0, 1), lesson: `${p.lesson.id}#${p.anchor}`, style: q.scenario ? 'scenario' : 'best-answer', difficulty: 3, seconds: 75, ...(q.scenario ? { scenario: q.scenario } : {}), stem: q.stem, select: 1,
    choices: q.choices.map((c, i) => ({ id: 'abcdef'[i], text: c.text, correct: c.correct, why: c.why, ...(!c.correct && c.tempting ? { tempting: c.tempting } : {}), ...(!c.correct && c.when ? { when: c.when } : {}) })), explanation: q.explanation, clues: q.clues.length ? q.clues : [''], misconception: q.misconception, refs }
  const r = await supabase.from('content_corrections').insert({ kind: 'question', content_id: id, objective: p.lesson.objective, source: JSON.stringify(source), origin: 'ai', note: '' }); if (r.error) { console.error('keep question:', r.error.code); return { error: 'The question was not saved. Try again.' } } revalidatePath('/editor'); return { id }
}
