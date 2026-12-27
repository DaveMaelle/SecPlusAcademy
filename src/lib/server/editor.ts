import 'server-only'
import { randomBytes } from 'node:crypto'
import { parse, stringify } from 'yaml'
import type { Kind } from '@/lib/content/rules'
import { STYLES } from '@/lib/content/schema'
import { acronymEntries, builtItem, diagramById, flashcards, lessons, manifest, misconceptions, practicals, questions, references, topics } from './content'

export const KINDS: Record<Kind, string> = { lesson: 'Lesson', question: 'Question', practical: 'Lab or PBQ', flashcard: 'Flashcard', acronym: 'Acronym' }
export type Row = { id: string; kind: Kind; content_id: string; objective: string; source: string; note: string; origin: 'edit' | 'import' | 'ai'; status: 'draft' | 'live' | 'replaced' | 'withdrawn'; hidden: boolean; base_hash: string | null; content_hash: string | null; created_at: string; updated_at: string; published_at: string | null; ended_at: string | null }
const acronymName = new Map(manifest.acronyms.map((a) => [a.id, a.acronym]))
/** A short name for an item, also when it exists only as a draft. */
export function titleOf(kind: Kind, id: string, source?: string): string {
  const hit = kind === 'acronym' ? { t: acronymName.get(id) } : kind === 'lesson' ? { t: lessons.find((x) => x.id === id)?.title } : kind === 'question' ? { t: questions.find((x) => x.id === id)?.stem } : kind === 'practical' ? { t: practicals.find((x) => x.id === id)?.title } : { t: flashcards.find((x) => x.id === id)?.front }
  if (hit.t) return hit.t; const b = builtItem(kind, id) as { title?: string; stem?: string; front?: string } | undefined; let d = b; if (!d && source && kind !== 'lesson') try { d = JSON.parse(source) } catch { /* the id has to do */ } return d?.stem ?? d?.title ?? d?.front ?? id
}
/** Finds items by id or by their words. Unlike the search page, this includes questions, so only the owner gets it, and never during a timed exam. */
export function findItems(q: string): { kind: Kind; id: string; title: string }[] {
  const ws = q.toLowerCase().split(/\s+/).filter(Boolean); if (!ws.length) return []; const ok = (...t: (string | undefined)[]) => { const s = t.join(' ').toLowerCase(); return ws.every((w) => s.includes(w)) }
  return [...lessons.filter((l) => ok(l.id, l.title)).map((l) => ({ kind: 'lesson' as const, id: l.id, title: l.title })), ...practicals.filter((p) => ok(p.id, p.title)).map((p) => ({ kind: 'practical' as const, id: p.id, title: p.title })),
    ...acronymEntries.filter((a) => ok(a.id, acronymName.get(a.id))).map((a) => ({ kind: 'acronym' as const, id: a.id, title: acronymName.get(a.id) ?? a.id })), ...flashcards.filter((c) => ok(c.id, c.front, c.back)).map((c) => ({ kind: 'flashcard' as const, id: c.id, title: c.front })),
    ...questions.filter((x) => ok(x.id, x.scenario, x.stem, ...x.choices.map((c) => c.text))).map((x) => ({ kind: 'question' as const, id: x.id, title: x.stem }))].slice(0, 60)
}
/** Practicals are stored as JSON and edited as YAML. Everything else is edited as it is stored. */
export const toText = (kind: Kind, source: string) => { if (kind !== 'practical') return source; try { return stringify(parse(source), { lineWidth: 0 }) } catch { return source } }
const cut = (s: string, n = 110) => (s.length > n ? `${s.slice(0, n)}…` : s)
export function editorOptions(kind: Kind, objective: string, source: string) {
  const own = topics.filter((t) => t.objective === objective).map((t) => ({ id: t.id, label: cut(`${t.number} ${t.title}`) })); const q = kind === 'question'; const used = q ? ((JSON.parse(source) as { topics?: string[] }).topics ?? []) : []
  return { topics: [...own, ...topics.filter((t) => t.objective !== objective && used.includes(t.id)).map((t) => ({ id: t.id, label: cut(`${t.objective}, ${t.number} ${t.title}`) }))], misconceptions: q ? misconceptions.map((m) => ({ id: m.id, label: cut(m.label) })).sort((a, b) => a.label.localeCompare(b.label)) : [], references: q ? references.map((r) => ({ id: r.id, label: cut(r.title) })).sort((a, b) => a.label.localeCompare(b.label)) : [],
    sections: q ? lessons.filter((l) => l.objective[0] === objective[0]).flatMap((l) => l.sections.map((s) => ({ id: `${l.id}#${s.anchor}`, label: cut(`${l.title}: ${s.title}`) }))) : [], styles: q ? [...STYLES] : [], diagrams: kind === 'lesson' ? Object.fromEntries([...source.matchAll(/::diagram\{#([\w.-]+)\}/g)].flatMap((m) => { const d = diagramById.get(m[1]); return d ? [[m[1], d]] : [] })) : {} }
}
/** An empty question or card for an objective. The id is made here, so it cannot clash with one from Git. */
export function blank(kind: 'question' | 'flashcard', objective: string) {
  const id = `own-${objective}-${randomBytes(4).toString('hex')}`; const topic = topics.find((t) => t.objective === objective)?.id ?? ''
  return { id, source: JSON.stringify(kind === 'flashcard' ? { id, topic, kind: 'definition', front: '', back: '' } : { id, topics: [topic], lesson: '', style: 'scenario', difficulty: 3, seconds: 75, stem: '', select: 1, choices: [...'abcd'].map((c) => ({ id: c, text: '', correct: c === 'a', why: '' })), explanation: '', clues: [''], misconception: '', refs: ['comptia-sy0-701'] }) }
}
