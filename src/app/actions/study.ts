'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { gradeQuestion } from '@/lib/engine/grade'
import { feedback, lessonById, objectiveById, practicalById, questionById, type Feedback } from '@/lib/server/content'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

const Answer = z.object({ id: z.string(), selected: z.array(z.string()).min(1).max(6), confidence: z.number().int().min(1).max(3).nullable(), ms: z.number().int().min(0).max(3_600_000), hint: z.boolean() })
export async function answerQuestion(input: z.infer<typeof Answer>): Promise<Feedback> {
  const { supabase } = await requireUser(); const a = Answer.parse(input); const q = questionById.get(a.id); if (!q) throw new Error('Unknown question')
  const known = new Set(q.choices.map((c) => c.id)); const selected = a.selected.filter((s) => known.has(s)); const correct = gradeQuestion(q, selected)
  must(await supabase.from('question_attempts').insert({ question_id: q.id, content_hash: q.hash, selected, is_correct: correct, confidence: a.confidence, hint_used: a.hint, ms_spent: a.ms }).select('id').single())
  return feedback(q, correct)
}
const Section = z.object({ lesson: z.string(), anchor: z.string().max(200), read: z.boolean() })
export async function markSection(input: z.infer<typeof Section>) {
  const { supabase } = await requireUser(); const s = Section.parse(input); if (!lessonById.get(s.lesson)?.sections.some((x) => x.anchor === s.anchor)) throw new Error('Unknown section')
  const r = await supabase.rpc('touch_lesson', { p_lesson: s.lesson, p_anchor: s.anchor, p_seconds: 0, p_read: s.read }); if (r.error) must(r)
}
const Note = z.object({ id: z.uuid().optional(), lesson: z.string().nullable(), anchor: z.string().max(200).nullable(), body: z.string().trim().min(1).max(20000) })
export async function saveNote(input: z.infer<typeof Note>) {
  const { supabase } = await requireUser(); const n = Note.parse(input); const now = new Date().toISOString()
  const row = must(n.id ? await supabase.from('notes').update({ body: n.body, updated_at: now }).eq('id', n.id).select('id,anchor,body,updated_at').single() : await supabase.from('notes').insert({ lesson_id: n.lesson, anchor: n.anchor, body: n.body }).select('id,anchor,body,updated_at').single())
  revalidatePath('/notes'); return row as { id: string; anchor: string | null; body: string; updated_at: string }
}
export async function deleteRow(table: 'notes' | 'bookmarks' | 'highlights' | 'user_flashcards', id: string) {
  const { supabase } = await requireUser(); const t = z.enum(['notes', 'bookmarks', 'highlights', 'user_flashcards']).parse(table); must({ ...(await supabase.from(t).delete().eq('id', z.uuid().parse(id))), data: true })
  if (t === 'user_flashcards') await supabase.from('flashcard_schedules').delete().eq('card_key', `u:${id}`); revalidatePath('/', 'layout')
}
const Bookmark = z.object({ kind: z.enum(['lesson', 'question', 'practical', 'acronym']), ref: z.string().max(200), anchor: z.string().max(200).default(''), label: z.string().max(300), on: z.boolean() })
export async function setBookmark(input: z.input<typeof Bookmark>) {
  const { supabase } = await requireUser(); const b = Bookmark.parse(input)
  const r = b.on ? await supabase.from('bookmarks').upsert({ kind: b.kind, ref: b.ref, anchor: b.anchor, label: b.label }, { onConflict: 'user_id,kind,ref,anchor', ignoreDuplicates: true }) : await supabase.from('bookmarks').delete().match({ kind: b.kind, ref: b.ref, anchor: b.anchor })
  must({ ...r, data: true }); revalidatePath('/bookmarks')
}
export async function addHighlight(input: { lesson: string; anchor: string; quote: string }) {
  const { supabase } = await requireUser(); const h = z.object({ lesson: z.string(), anchor: z.string().max(200), quote: z.string().trim().min(2).max(2000) }).parse(input)
  return must(await supabase.from('highlights').insert({ lesson_id: h.lesson, anchor: h.anchor, quote: h.quote }).select('id,anchor,quote').single()) as { id: string; anchor: string; quote: string }
}
export async function saveTeachBack(input: { lesson: string; prompt: string; body: string; checklist: Record<string, boolean> }) {
  const { supabase } = await requireUser(); const t = z.object({ lesson: z.string(), prompt: z.string(), body: z.string().trim().min(1).max(20000), checklist: z.record(z.string(), z.boolean()) }).parse(input)
  return must(await supabase.from('teach_backs').insert({ lesson_id: t.lesson, prompt_id: t.prompt, body: t.body, checklist: t.checklist }).select('id,body,checklist,created_at').single()) as { id: string; body: string; checklist: Record<string, boolean>; created_at: string }
}
export async function saveMistakeNote(question: string, note: string, resolved: boolean) {
  const { supabase } = await requireUser(); if (!questionById.has(question)) throw new Error('Unknown question')
  must({ ...(await supabase.from('mistake_resolutions').upsert({ question_id: question, note: z.string().max(4000).parse(note), resolved_at: resolved ? new Date().toISOString() : null, updated_at: new Date().toISOString() })), data: true }); revalidatePath('/mistakes')
}
const Report = z.object({ kind: z.enum(['lesson', 'question', 'practical', 'flashcard', 'acronym']), id: z.string().max(200), reason: z.string().max(100), detail: z.string().max(4000) })
export async function reportContent(input: z.infer<typeof Report>) {
  const { supabase } = await requireUser(); const r = Report.parse(input); if (r.kind === 'practical' && !practicalById.has(r.id)) throw new Error('Unknown item')
  must({ ...(await supabase.from('content_reports').insert({ kind: r.kind, content_id: r.id, reason: r.reason, detail: r.detail })), data: true })
}
const Card = z.object({ id: z.uuid().optional(), objective: z.string().nullable(), front: z.string().trim().min(1).max(4000), back: z.string().trim().min(1).max(4000), tags: z.array(z.string().trim().min(1).max(40)).max(12) })
export async function saveCard(input: z.infer<typeof Card>) {
  const { supabase } = await requireUser(); const c = Card.parse(input); if (c.objective && !objectiveById.has(c.objective)) throw new Error('Unknown objective')
  const row = { objective_id: c.objective, front: c.front, back: c.back, tags: c.tags, updated_at: new Date().toISOString() }
  must({ ...(c.id ? await supabase.from('user_flashcards').update(row).eq('id', c.id) : await supabase.from('user_flashcards').insert(row)), data: true }); revalidatePath('/flashcards')
}
