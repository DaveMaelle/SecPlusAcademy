'use server'
import { revalidatePath } from 'next/cache'
import { parse } from 'yaml'
import { z } from 'zod'
import { omit, type Kind } from '@/lib/content/rules'
import { acronymEntries, builtItem, flashcards, hashOf, lessons, practicals, questions } from '@/lib/server/content'
import { compile, crossCheck, currentSource } from '@/lib/server/corrections'
import { isOwner, requireUser, timedExamRunning } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'
import { ensureContent } from '@/lib/server/sync'

export type Result = { ok?: string; error?: string; issues?: string[]; draft?: { id: string; stamp: string } }
const KIND = z.enum(['lesson', 'question', 'practical', 'flashcard', 'acronym']); const LOCKED: Result = { error: 'A timed exam is running, and the editor shows answers. Finish the exam first.' }
const first = (issues: string[]) => issues.slice(0, 12)
/** Every action starts here: only the owner, and never during a timed exam. */
async function enter() { const u = await requireUser(); if (!(await isOwner())) throw new Error('Only the owner can edit content'); return { ...u, locked: await timedExamRunning() } }
/** The version that learners see. Nothing, if the item is new or out of use. */
const onScreen = (kind: Kind, id: string): object | undefined => ({ lesson: lessons, question: questions, practical: practicals, flashcard: flashcards, acronym: acronymEntries })[kind].find((x) => x.id === id)

const Draft = z.object({ draft: z.object({ id: z.uuid(), stamp: z.string().max(60) }).nullable(), kind: KIND, id: z.string().regex(/^[a-z0-9.-]{1,120}$/), objective: z.string().max(10), text: z.string().min(2).max(200_000), note: z.string().trim().max(2000) })
/** Practicals are edited as YAML and stored as JSON. Everything else already arrives in its stored form. */
const toSource = (kind: Kind, text: string) => { if (kind !== 'practical') return text; try { return JSON.stringify(parse(text) ?? null) } catch (e) { return { error: `This is not readable YAML: ${(e as Error).message.split('\n')[0]}` } } }
export async function saveDraft(input: z.infer<typeof Draft>): Promise<Result> {
  const { supabase, locked } = await enter(); if (locked) return LOCKED; const d = Draft.parse(input); const source = toSource(d.kind, d.text); if (typeof source !== 'string') return source
  const { issues } = compile(d.kind, d.id, d.objective, source); const row = { source, note: d.note, objective: d.objective, updated_at: new Date().toISOString() }
  if (d.draft) {
    const r = await supabase.from('content_corrections').update(row).match({ id: d.draft.id, status: 'draft', updated_at: d.draft.stamp }).select('id,updated_at').maybeSingle(); if (r.error) must(r)
    if (!r.data) return { error: 'This draft was changed or published in another window. Reload the page to see it.' }; revalidatePath('/editor'); return { ok: 'Draft saved.', issues: first(issues), draft: { id: r.data.id, stamp: r.data.updated_at } }
  }
  const r = await supabase.from('content_corrections').insert({ ...row, kind: d.kind, content_id: d.id }).select('id,updated_at').maybeSingle(); if (r.error?.code === '23505') return { error: 'There is already a draft for this item. Reload the page to see it.' }
  const saved = must(r) as { id: string; updated_at: string }; revalidatePath('/editor'); return { ok: 'Draft saved.', issues: first(issues), draft: { id: saved.id, stamp: saved.updated_at } }
}
export async function publishDraft(input: { id: string; stamp: string }): Promise<Result> {
  const { supabase, locked } = await enter(); if (locked) return LOCKED; const d = z.object({ id: z.uuid(), stamp: z.string().max(60) }).parse(input)
  const q = await supabase.from('content_corrections').select('id,kind,content_id,objective,source,note').match({ id: d.id, status: 'draft', updated_at: d.stamp }).maybeSingle(); if (q.error) must(q)
  const row = q.data as { id: string; kind: Kind; content_id: string; objective: string; source: string; note: string } | null; if (!row) return { error: 'This draft was changed or published in another window. Reload the page to see it.' }
  const { item, issues } = compile(row.kind, row.content_id, row.objective, row.source); if (!item || issues.length) return { error: 'Not published. Correct these points first.', issues: first(issues) }
  const more = crossCheck(item); if (more.length) return { error: 'Not published. Correct these points first.', issues: first(more) }
  if (!row.note) return { error: 'Write down what you changed and why. The note stays with this version.' }; const base = builtItem(row.kind, row.content_id); const now = onScreen(row.kind, row.content_id)
  if (now && hashOf(now) === hashOf(item.item)) return { error: 'This is the same as the version on screen, so there is nothing to publish.' }
  return finish(supabase, await supabase.rpc('publish_correction', { p_id: row.id, p_content_hash: hashOf(item.item), p_base_hash: base ? hashOf(base) : null, p_hidden: false }), 'Published. Everyone who uses this app sees it now.')
}
async function finish(supabase: Parameters<typeof ensureContent>[0], r: { error: { code?: string; message: string } | null }, ok: string): Promise<Result> {
  if (r.error?.code === 'P0002') return { error: 'This changed in another window. Reload the page.' }; if (r.error) must({ ...r, data: null })
  const state = await ensureContent(supabase, true); revalidatePath('/', 'layout'); return state === 'behind' ? { error: 'Published, but the copy in the database could not be brought up to date. The app tries again by itself.' } : { ok }
}
export async function discardDraft(id: string): Promise<Result> { const { supabase } = await enter(); must({ ...(await supabase.from('content_corrections').delete().match({ id: z.uuid().parse(id), status: 'draft' })), data: true }); revalidatePath('/editor'); return { ok: 'Draft deleted.' } }
/** Shows the version that came with the app again. */
export async function withdraw(id: string): Promise<Result> { const { supabase, locked } = await enter(); if (locked) return LOCKED; return finish(supabase, await supabase.rpc('end_correction', { p_id: z.uuid().parse(id) }), 'The version that came with the app is back.') }
/** Takes a question, card or exercise out of use without touching anybody's history, or brings it back. */
export async function setHidden(kindIn: string, id: string, hidden: boolean, note: string): Promise<Result> {
  const { supabase, locked } = await enter(); if (locked) return LOCKED; const kind = z.enum(['question', 'practical', 'flashcard']).parse(kindIn); const reason = z.string().trim().max(2000).parse(note); if (hidden && !reason) return { error: 'Write down why you are taking this out of use.' }
  const live = await supabase.from('content_corrections').select('source,objective').match({ kind, content_id: id, status: 'live' }).maybeSingle(); if (live.error) must(live)
  const now = live.data ?? currentSource(kind, id); if (!now) return { error: 'This item does not exist.' }; const { item } = compile(kind, id, now.objective, now.source); if (!item) return { error: 'This item cannot be read.' }
  const draft = await supabase.from('content_corrections').insert({ kind, content_id: id, objective: now.objective, source: now.source, note: reason || 'Back in use.' }).select('id').maybeSingle(); if (draft.error?.code === '23505') return { error: 'There is a draft for this item. Publish or delete it first.' }
  const base = builtItem(kind, id); return finish(supabase, await supabase.rpc('publish_correction', { p_id: (must(draft) as { id: string }).id, p_content_hash: hashOf(item.item), p_base_hash: base ? hashOf(base) : null, p_hidden: hidden }), hidden ? 'Out of use. Past answers still count.' : 'Back in use.')
}
export async function resolveReport(id: string, status: 'fixed' | 'rejected'): Promise<Result> { const { supabase } = await enter(); must({ ...(await supabase.rpc('resolve_report', { p_id: z.uuid().parse(id), p_status: z.enum(['fixed', 'rejected']).parse(status) })), data: true }); revalidatePath('/editor'); return { ok: status === 'fixed' ? 'Marked as corrected.' : 'Closed.' } }

/** Takes a list of questions or flashcards as YAML or JSON and stores each one as a draft. Nothing goes live from here. */
export async function importItems(_: Result | null, form: FormData): Promise<Result> {
  const { supabase, locked } = await enter(); if (locked) return LOCKED; const kind = z.enum(['question', 'flashcard']).parse(form.get('kind')); const file = form.get('file'); const text = (file instanceof File && file.size ? await file.text() : String(form.get('text') ?? '')).slice(0, 1_000_000)
  let list: unknown; try { list = parse(text) } catch (e) { return { error: `This is not readable YAML or JSON: ${(e as Error).message.split('\n')[0]}` } }
  if (!Array.isArray(list) || !list.length) return { error: 'This is not a list of items.' }; if (list.length > 200) return { error: 'At most 200 items at a time.' }; const issues: string[] = []; let saved = 0
  for (const [i, raw] of list.entries()) {
    const x = (raw ?? {}) as Record<string, unknown>; const id = String(x.id ?? ''); const name = id || `item ${i + 1}`; const topic = kind === 'question' ? (x.topics as string[] | undefined)?.[0] : x.topic; const objective = String(x.objective ?? topic ?? '').split('/')[0]
    if (!/^[a-z0-9.-]{1,120}$/.test(id)) { issues.push(`${name}: needs an id with small letters, digits, dots and hyphens`); continue }
    const c = compile(kind, id, objective, JSON.stringify(omit(x, 'objective', 'hash'))); if (!c.item) { issues.push(`${name}: ${c.issues[0]}`); continue }
    const r = await supabase.from('content_corrections').insert({ kind, content_id: id, objective, source: JSON.stringify(omit(c.item.item as { objective?: string; hash?: string }, 'objective', 'hash')), origin: 'import', note: 'Imported' })
    if (r.error) { issues.push(`${name}: ${r.error.code === '23505' ? 'there is already a draft for it' : 'was not saved'}`); if (r.error.code !== '23505') console.error('import:', r.error.code, r.error.message); continue }
    saved++; if (c.issues.length) issues.push(`${name}: saved, but ${c.issues[0]}`)
  }
  revalidatePath('/editor'); return { ...(saved ? { ok: `${saved} of ${list.length} saved as drafts. Check and publish them one by one.` } : { error: 'Nothing was imported.' }), issues: issues.slice(0, 30) }
}
