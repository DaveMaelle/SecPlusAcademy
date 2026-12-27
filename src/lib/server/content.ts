import 'server-only'
// Compiled by `npm run content`. Server-only: importing this from a client component fails the build, so answer keys cannot leak into a bundle.
import acronymEntriesJson from '@/generated/acronymEntries.json'
import coverageJson from '@/generated/coverage.json'
import diagramsJson from '@/generated/diagrams.json'
import flashcardsJson from '@/generated/flashcards.json'
import lessonsJson from '@/generated/lessons.json'
import manifestJson from '@/generated/manifest.json'
import misconceptionsJson from '@/generated/misconceptions.json'
import portDrillsJson from '@/generated/portDrills.json'
import practicalsJson from '@/generated/practicals.json'
import protocolsJson from '@/generated/protocols.json'
import practicalIdsJson from '@/generated/practicalIds.json'
import questionsJson from '@/generated/questions.json'
import referencesJson from '@/generated/references.json'
import releaseJson from '@/generated/release.json'
import reviewsJson from '@/generated/reviews.json'
import termNotesJson from '@/generated/termNotes.json'
import type { Context, Kind } from '@/lib/content/rules'
import { anchorsIn, hash, sealPractical, sealQuestion } from '@/lib/content/rules'
import type * as S from '@/lib/content/schema'
import { coverage as cover, type ObjectiveCoverage } from '@/lib/engine/coverage'
import { shuffle, type Candidate } from '@/lib/engine/select'

export const manifest = manifestJson as unknown as S.Manifest; export const diagrams = diagramsJson as unknown as S.Diagram[]; export const references = referencesJson as unknown as S.Reference[]; export const misconceptions = misconceptionsJson as unknown as S.Misconception[]
export const termNotes = termNotesJson as S.TermNote[]; export const protocols = protocolsJson as unknown as S.Protocol[]; export const portDrills = portDrillsJson as unknown as S.PortDrill[]
// What this build was made with. The lists below start as copies of it, and corrections from the content editor are laid over them (see overlay).
const built = { lessons: lessonsJson as unknown as S.Lesson[], questions: questionsJson as unknown as S.Question[], practicals: practicalsJson as unknown as S.Practical[], flashcards: flashcardsJson as unknown as S.Flashcard[], acronymEntries: acronymEntriesJson as unknown as S.AcronymEntry[], hash: releaseJson.hash }
export const lessons = [...built.lessons]; export const questions = [...built.questions]; export const practicals = [...built.practicals]; export const flashcards = [...built.flashcards]; export const acronymEntries = [...built.acronymEntries]
export const coverage = { ...(coverageJson as unknown as { objectives: ObjectiveCoverage[]; totals: { topics: number; taught: number; objectivesTaught: number } }) }
/** Identifies the content on screen: the build, plus any corrections. */
export const release = { hash: built.hash }; export const practicalIds = practicalIdsJson as Record<string, string[]>

export const objectives = manifest.domains.flatMap((d) => d.objectives); export const lessonById = new Map(lessons.map((l) => [l.id, l])); export const questionById = new Map(questions.map((q) => [q.id, q]))
export const practicalById = new Map(practicals.map((p) => [p.id, p])); export const objectiveById = new Map(objectives.map((o) => [o.id, o])); export const domainOf = (objective: string) => `${objective[0]}.0`
export const misconceptionById = new Map(misconceptions.map((m) => [m.id, m])); export const diagramById = new Map(diagrams.map((d) => [d.id, d])); export const referenceById = new Map(references.map((r) => [r.id, r]))
export type FlatTopic = Omit<S.Topic, 'children'> & { objective: string; parents: string[] }
export const topics: FlatTopic[] = []
const walk = (objective: string, list: S.Topic[], parents: string[]) => list.forEach(({ children, ...t }) => { topics.push({ ...t, objective, parents }); walk(objective, children, [...parents, t.id]) })
objectives.forEach((o) => walk(o.id, o.topics, [])); export const topicById = new Map(topics.map((t) => [t.id, t]))

const candidate = (q: S.Question): Candidate => ({ id: q.id, domain: domainOf(q.objective), objective: q.objective, topics: q.topics, difficulty: q.difficulty, style: q.style })
export const candidates: Candidate[] = questions.map(candidate)

const anchors = new Map(lessons.map((l) => [l.id, anchorsIn(l.body)]))
/** What a corrected item may refer to: the same rules as in the build. */
export const context: Context = { topics: topicById, references: new Set(references.map((r) => r.id)), misconceptions: new Set(misconceptions.map((m) => m.id)), diagrams: new Set(diagrams.map((d) => d.id)), acronyms: manifest.acronyms, anchors: (id) => anchors.get(id) ?? null }
export type Item = { kind: 'lesson'; item: S.Lesson } | { kind: 'question'; item: S.Question } | { kind: 'practical'; item: S.Practical } | { kind: 'flashcard'; item: S.Flashcard } | { kind: 'acronym'; item: S.AcronymEntry }
/** The item as it was in the build, before any correction. */
export const builtItem = (kind: Kind, id: string): S.Lesson | S.Question | S.Practical | S.Flashcard | S.AcronymEntry | undefined => ({ lesson: built.lessons, question: built.questions, practical: built.practicals, flashcard: built.flashcards, acronym: built.acronymEntries })[kind].find((x) => x.id === id)
export const hashOf = (x: object) => (x as { hash?: string }).hash ?? hash(x)
export type Change = Item & { hidden?: boolean }
/** Items that differ from the build, as "kind/id". */
export const corrected = new Set<string>()
/** Puts corrected items in place of the built ones, all at once. The same lists stay in use, so every page sees the change. A hidden item is no longer offered, but history can still show it. */
export function overlay(input: Change[]) {
  const changes = input.map((c): Change => (c.kind === 'question' ? { ...c, item: sealQuestion(c.item) } : c.kind === 'practical' ? { ...c, item: sealPractical(c.item) } : c))
  corrected.clear(); for (const c of changes) corrected.add(`${c.kind}/${c.item.id}`)
  const put = <T extends { id: string }>(kind: Kind, list: T[], from: T[], byId?: Map<string, T>) => {
    const mine = changes.filter((c) => c.kind === kind); const all = new Map(from.map((x) => [x.id, x])); for (const c of mine) all.set(c.item.id, c.item as unknown as T)
    const hidden = new Set(mine.filter((c) => c.hidden).map((c) => c.item.id)); list.length = 0; for (const x of all.values()) if (!hidden.has(x.id)) list.push(x)
    if (byId) { byId.clear(); for (const [id, x] of all) byId.set(id, x) }
  }
  put('lesson', lessons, built.lessons, lessonById); anchors.clear(); for (const l of lessons) anchors.set(l.id, anchorsIn(l.body))
  put('question', questions, built.questions, questionById); put('practical', practicals, built.practicals, practicalById); put('flashcard', flashcards, built.flashcards); put('acronym', acronymEntries, built.acronymEntries)
  candidates.length = 0; for (const q of questions) candidates.push(candidate(q))
  Object.assign(coverage, changes.length ? cover({ manifest, lessons, questions, flashcards, practicals, references, reviews: reviewsJson as Record<string, { reviewer: string; date: string }> }) : coverageJson)
  release.hash = changes.length ? `${built.hash}.${hash(changes.map((c) => `${c.kind}/${c.item.id}/${hashOf(c.item)}/${!!c.hidden}`).sort()).slice(0, 8)}` : built.hash
}

/** Repeatable randomness from a string, so a reloaded page shows the same order without storing it. */
export function seeded(seed: string) {
  let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// What a browser may see before answering: no key, no rationale, no hints.
export type PublicQuestion = { id: string; objective: string; difficulty: number; style: string; scenario?: string; stem: string; select: number; choices: { id: string; text: string }[]; hint: string }
export const publicQuestion = (q: S.Question, order: string[] | (() => number)): PublicQuestion => {
  const cs = Array.isArray(order) ? order.map((id) => q.choices.find((c) => c.id === id)).filter((c) => !!c) : shuffle(q.choices, order)
  return { id: q.id, objective: q.objective, difficulty: q.difficulty, style: q.style, scenario: q.scenario, stem: q.stem, select: q.select, choices: cs.map((c) => ({ id: c.id, text: c.text })), hint: q.clues[0] }
}
export type Feedback = { correct: boolean; explanation: string; clues: string[]; choices: { id: string; text: string; correct: boolean; why: string; tempting?: string; when?: string }[]; misconception: string; lesson: { href: string; title: string }; refs: { title: string; url: string }[] }
export const feedback = (q: S.Question, correct: boolean): Feedback => {
  const l = lessonById.get(q.lesson.split('#')[0])!
  return { correct, explanation: q.explanation, clues: q.clues, choices: q.choices.map(({ id, text, correct: c, why, tempting, when }) => ({ id, text, correct: c, why, tempting, when: when && /^Right in no case\b[^,;]*\.$/.test(when) && when.length < 40 ? undefined : when })) /* some choices are never right, and then there is nothing to say */, misconception: misconceptionById.get(q.misconception)!.label,
    lesson: { href: `/lessons/${q.lesson}`, title: l.title }, refs: q.refs.map((r) => referenceById.get(r)!).map(({ title, url }) => ({ title, url })) }
}
export type PublicTask = { id: string; kind: S.Task['kind']; title: string; instructions: string; points: number; guided?: string; choose?: number; rowHeader?: string
  options?: { id: string; label: string }[]; items?: { id: string; text: string }[]; columns?: { id: string; label: string; options: { id: string; label: string }[] }[]; rows?: { id: string; label: string }[] }
export type Mode = 'guided' | 'independent' | 'assessment'
export function publicTasks(p: S.Practical, mode: Mode, seed: string): PublicTask[] {
  return p.tasks.map((t) => {
    const base = { id: t.id, kind: t.kind, title: t.title, instructions: t.instructions, points: t.points, ...(mode === 'guided' ? { guided: t.guided } : {}) }; const rng = seeded(`${seed}/${t.id}`)
    if (t.kind === 'match') return { ...base, options: shuffle(t.options, rng), items: t.items.map(({ id, text }) => ({ id, text })) }
    if (t.kind === 'order') return { ...base, items: shuffle(t.items, rng).map(({ id, text }) => ({ id, text })) }
    if (t.kind === 'select') return { ...base, choose: t.choose, options: shuffle(t.options, rng).map(({ id, text }) => ({ id, label: text })) }
    return { ...base, rowHeader: t.rowHeader, columns: t.columns, rows: t.rows.map(({ id, label }) => ({ id, label })) }
  })
}
