import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkAcronym, checkFlashcard, checkPractical, checkQuestion, compileLesson, fingerprint, lessonLinks, lessonSource, omit, openPractical, openQuestion, similarity, TOO_SIMILAR, anchorsIn, type Kind } from '@/lib/content/rules'
import type * as S from '@/lib/content/schema'
import { acronymEntries, builtItem, context, flashcards, hashOf, lessonById, misconceptions, overlay, practicalById, practicalIds, questionById, questions, lessons, topicById, type Change, type Item } from './content'

export type LiveRow = { id: string; kind: Kind; content_id: string; objective: string; source: string; hidden: boolean; content_hash: string; base_hash: string | null }
/** live: shown. changed: shown, but the app's own version was updated since. merged: the app contains it now. broken: no longer passes the checks, so the app's version is shown. */
export type LiveState = 'live' | 'changed' | 'merged' | 'broken'
let known: string | null = null; let quietUntil = 0; let states = new Map<string, { state: LiveState; issues: string[] }>(); let available = true
export const correctionState = (id: string) => states.get(id); export const correctionsAvailable = () => available

/** Checks one item in its source form (a lesson file, or JSON) against the same rules as the build. */
export function compile(kind: Kind, id: string, objective: string, source: string): { item: Item | null; issues: string[] } {
  const issues: string[] = []; const err = (_: string, m: string) => { issues.push(m) }; let data: unknown
  if (kind !== 'lesson') try { data = JSON.parse(source) } catch { return { item: null, issues: ['is not readable'] } }
  const item = kind === 'lesson' ? compileLesson(source, id, context, err) : kind === 'question' ? checkQuestion(data, objective, id, context, err) : kind === 'flashcard' ? checkFlashcard(data, objective, id, context, err) : kind === 'practical' ? checkPractical(data, id, context, err) : checkAcronym(data, id, context, err)
  if (item && item.id !== id) issues.push(`has the id ${item.id}, but it must stay ${id}`); if (item && kind === 'lesson') lessonLinks(item as S.Lesson, context, err)
  return { item: item && ({ kind, item } as Item), issues }
}
/** Checks that need the other items too. Used before publishing. */
export function crossCheck({ kind, item }: Item): string[] {
  const out: string[] = []
  if (kind === 'question') { const f = fingerprint(item); for (const q of questions) if (q.id !== item.id && similarity(f, fingerprint(q)) > TOO_SIMILAR) out.push(`is nearly the same as question ${q.id}`) }
  if (kind === 'flashcard') { const same = flashcards.find((c) => c.id !== item.id && c.front.toLowerCase() === item.front.toLowerCase()); if (same) out.push(`has the same front as card ${same.id}`) }
  if (kind === 'lesson') {
    const now = lessonById.get(item.id); const here = anchorsIn(item.body); const lost = new Set<string>(); const need = (ref: string, by: string) => { const [l, a] = ref.split('#'); if (l === item.id && a && !here.has(a)) lost.add(`has no section "${a}" any more, but ${by} links to it`) }
    for (const t of Object.keys(now?.topics ?? {})) if (!item.topics[t]) out.push(`no longer explains the official topic "${topicById.get(t)?.title}"`)
    for (const l of lessons) if (l.id !== item.id) for (const t of Object.keys(item.topics)) if (l.topics[t]) out.push(`claims a topic that ${l.id} already explains: "${topicById.get(t)?.title}"`)
    for (const q of questions) need(q.lesson, `question ${q.id}`); for (const m of misconceptions) need(m.lesson, 'the mistake notebook'); for (const l of lessons) if (l.id !== item.id) for (const m of l.body.matchAll(/\]\(\/lessons\/([^)\s]+)\)/g)) need(m[1], `lesson ${l.id}`)
    out.push(...[...lost].slice(0, 8))
  }
  return out
}
/** The version on screen, in the form that the editor changes. */
export function currentSource(kind: Kind, id: string): { source: string; objective: string; title: string } | null {
  const text = (o: unknown) => JSON.stringify(o)
  if (kind === 'lesson') { const l = lessonById.get(id); return l ? { source: lessonSource(l), objective: l.objective, title: l.title } : null }
  if (kind === 'question') { const q = questionById.get(id); return q ? { source: text(openQuestion(q)), objective: q.objective, title: q.stem } : null }
  if (kind === 'practical') { const p = practicalById.get(id); return p ? { source: text(openPractical(p, practicalIds)), objective: p.objective, title: p.title } : null }
  if (kind === 'flashcard') { const c = flashcards.find((x) => x.id === id) ?? (builtItem(kind, id) as S.Flashcard | undefined); return c ? { source: text(omit(c, 'objective', 'hash')), objective: c.objective, title: c.front } : null }
  const a = acronymEntries.find((x) => x.id === id) ?? (builtItem(kind, id) as S.AcronymEntry | undefined); return a ? { source: text(a), objective: a.objectives[0] ?? '', title: a.definition } : null
}

export function apply(rows: LiveRow[]) {
  const next: typeof states = new Map(); const changes: Change[] = []; overlay([])
  // Lessons first: a corrected question may link to a section that only the corrected lesson has.
  for (const group of [rows.filter((r) => r.kind === 'lesson'), rows.filter((r) => r.kind !== 'lesson')]) {
    for (const r of group) {
      const base = builtItem(r.kind, r.content_id); if (r.hidden ? !base && !!r.base_hash : base && hashOf(base) === r.content_hash) { next.set(r.id, { state: 'merged', issues: [] }); continue }
      const { item, issues } = compile(r.kind, r.content_id, r.objective, r.source)
      if (!item || (issues.length && !r.hidden)) { next.set(r.id, { state: 'broken', issues }); console.error('correction not applied:', r.kind, r.content_id, issues[0]); continue }
      next.set(r.id, { state: base && r.base_hash !== hashOf(base) ? 'changed' : 'live', issues: [] }); changes.push({ ...item, hidden: r.hidden })
    }
    if (changes.length) overlay(changes)
  }
  states = next
}
/** Asks the database whether the corrections changed since the last request, and applies them if they did. */
export async function refreshCorrections(supabase: SupabaseClient, now = false) {
  if (!now && Date.now() < quietUntil) return
  const r = await supabase.rpc('live_corrections', { p_known: known })
  if (r.error) { if (r.error.code === 'PGRST202') { available = false; quietUntil = Date.now() + 600_000 } /* this database does not have the editor's tables yet */ else console.error('corrections:', r.error.code, r.error.message); return }
  available = true; const d = r.data as { version: string; items?: LiveRow[] }; if (d.items && d.version !== known) { apply(d.items); known = d.version }
}
