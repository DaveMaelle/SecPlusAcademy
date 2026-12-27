// The rules for every single piece of content. The build (scripts/build-content.ts) and the content editor both use them,
// so a correction made in the app has to pass the same checks as the content in Git. Rules for the bank as a whole stay in the build.
import { createHash } from 'node:crypto'
import GithubSlugger from 'github-slugger'
import { parse, stringify } from 'yaml'
import type { z } from 'zod'
import * as S from './schema'

export type Kind = 'lesson' | 'question' | 'practical' | 'flashcard' | 'acronym'
/** What an item may refer to. `anchors` returns null for a lesson that does not exist. */
export type Context = { topics: Map<string, { objective: string }>; references: Set<string>; misconceptions: Set<string>; diagrams: Set<string>; acronyms: { id: string; acronym: string }[]; anchors: (lesson: string) => Set<string> | null }
export type Report = (where: string, message: string) => void
export const minTopicWords = 60
export const omit = <T extends object, K extends keyof T>(o: T, ...keys: K[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k as K))) as Omit<T, K>
export const hash = (o: unknown) => createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16)
export function check<T extends z.ZodType>(schema: T, data: unknown, where: string, err: Report): z.infer<T> | null {
  const r = schema.safeParse(data); if (r.success) return r.data
  for (const i of r.error.issues) err(where, `${i.path.join('.')}: ${i.message}`); return null
}
/** These fields are shown as plain text, so Markdown in them would appear as stray characters. */
const plainText = (err: Report, w: string, o: Record<string, string | undefined>) => Object.entries(o).forEach(([k, v]) => { if (v && /\*\*|`/.test(v)) err(w, `${k} is shown as plain text, but contains Markdown`) })
const topicRef = (ctx: Context, err: Report, where: string, t: string, objective?: string) => { const x = ctx.topics.get(t); if (!x) err(where, `unknown topic ${t}`); else if (objective && x.objective !== objective) err(where, `${t} is not part of objective ${objective}`) }
export const lessonLink = (ctx: Context, err: Report, where: string, ref: string) => { const [id, a] = ref.split('#'); const as = ctx.anchors(id); if (!as) err(where, `links to missing lesson ${id}`); else if (a && !as.has(a)) err(where, `links to missing section ${ref}`) }
export const anchorsIn = (body: string) => { const s = new GithubSlugger(); return new Set([...body.replace(/^```[\s\S]*?^```/gm, '').matchAll(/^##+ (.+)$/gm)].map((m) => s.slug(m[1].replace(/[*_`]/g, '')))) }

// --- lessons ---------------------------------------------------------------------------------------------------------
const countWords = (s: string) => (s.replace(/^```[\s\S]*?^```/gm, ' ').replace(/::+\w+(\{[^}]*\}|\[[^\]]*\])?/g, ' ').match(/[A-Za-z0-9][\w'’-]*/g) ?? []).length
/** The headings of a lesson, and how many words stand under each one, including its subsections. */
export function headings(body: string) {
  const slugger = new GithubSlugger(); const heads: { anchor: string; title: string; level: number; text: string }[] = []; let fence = false
  for (const line of body.split('\n')) {
    if (/^```/.test(line)) fence = !fence; const h = !fence && line.match(/^(##+) (.+)$/)
    if (h) heads.push({ anchor: slugger.slug(h[2].replace(/[*_`]/g, '')), title: h[2].replace(/[*_`]/g, ''), level: h[1].length, text: '' }); else if (heads.length) heads[heads.length - 1].text += `${line}\n`
  }
  const wordsUnder = (i: number) => { let n = countWords(heads[i].text); for (let j = i + 1; j < heads.length && heads[j].level > heads[i].level; j++) n += countWords(heads[j].text); return n }
  return { heads, wordsUnder }
}
/** A lesson file: YAML between --- lines, the text, and one ```checks block. */
export function compileLesson(source: string, where: string, ctx: Context, err: Report): S.Lesson | null {
  const f = source.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/); if (!f) { err(where, 'does not start with a --- block'); return null }
  let data: unknown; try { data = parse(f[1]) } catch (e) { err(where, `the --- block is not readable: ${(e as Error).message.split('\n')[0]}`); return null }
  const meta = check(S.LessonMeta, data, where, err); if (!meta) return null; const content = f[2]
  const m = content.match(/^```checks\n([\s\S]*?)^```\s*$/m); if (!m) { err(where, 'no ```checks block'); return null }
  let raw: unknown; try { raw = parse(m[1]) } catch (e) { err(where, `the checks block is not readable: ${(e as Error).message.split('\n')[0]}`); return null }
  if (!Array.isArray(raw)) { err(where, 'the checks block is not a list'); return null }
  const checks = raw.map((c, i) => check(S.Check, c, `${where} check ${i + 1}`, err)).filter((x) => x !== null)
  const body = content.replace(m[0], '').trim(); const { heads, wordsUnder } = headings(body)
  for (const [t, a] of Object.entries(meta.topics)) {
    const topic = ctx.topics.get(t); if (!topic) { err(where, `unknown topic ${t}`); continue }
    if (topic.objective !== meta.objective) err(where, `${t} belongs to ${topic.objective}`)
    const i = heads.findIndex((h) => h.anchor === a); if (i < 0) err(where, `${t} points at missing heading #${a}`)
    else if (wordsUnder(i) < minTopicWords) err(where, `${t}: #${a} explains the topic in only ${wordsUnder(i)} words (minimum ${minTopicWords})`)
  }
  meta.references.forEach((r) => { if (!ctx.references.has(r)) err(where, `unknown reference ${r}`) })
  const has = (d: string) => (body.match(new RegExp(`^:::+${d}\\b`, 'gm')) ?? []).length
  const dia = [...body.matchAll(/^::diagram\{#([\w.-]+)\}/gm)].map((x) => x[1]); dia.forEach((d) => { if (!ctx.diagrams.has(d)) err(where, `unknown diagram ${d}`) })
  const need: [boolean, string][] = [[has('example') >= 2, 'at least 2 worked examples'], [has('exam') >= 1, 'an exam-focus block'], [has('misconception') >= 1, 'a misconception block'], [dia.length >= 1, 'a diagram'],
    [/^\|.+\|$/m.test(body), 'a comparison table'], [heads.some((h) => h.level === 2 && /^Lesson summary/.test(h.title)), 'a "Lesson summary" section'], [checks.some((c) => c.type === 'teach'), 'a teach-it-back exercise'],
    ...(['recall', 'concept', 'compare', 'scenario', 'apply'] as const).map((k) => [checks.some((c) => c.type !== 'teach' && c.kind === k), `a ${k} check`] as [boolean, string])]
  need.forEach(([ok, what]) => { if (!ok) err(where, `is missing ${what}`) })
  if ((body.match(/^:::+/gm) ?? []).length % 2) err(where, 'has an unclosed ::: block')
  // Beginner rule: an official acronym must be spelled out at or before its first use in the lesson.
  const plain = body.replace(/^::diagram.*$/gm, '').replace(/`[^`\n]*\bAV:[^`\n]*`/g, '') // in a CVSS vector, AV is the attack vector, not antivirus
    .replace(/\]\([^)]*\)/g, ']')
  for (const a of new Set(ctx.acronyms.map((x) => x.acronym).filter((x) => x.length > 1 && !['IP', 'TCP/IP', 'IM', 'AI', 'USB', 'GPS', 'ISO', 'NIST', 'IEEE', 'HTML', 'BASH', 'SMS'].includes(x)))) {
    const esc = a.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); const first = plain.search(new RegExp(`(?<![\\w-])${esc}s?(?![\\w-])`)); if (first < 0) continue
    const near = plain.slice(Math.max(0, first - 90), first + 130)
    if (!new RegExp(`\\(\\*{0,2}${esc}s?\\*{0,2}[),;:]|(?<![\\w-])\\*{0,2}${esc}s?\\*{0,2} \\(|${esc}s?\\*{0,2}[,:]? (stands for|means|is short for)`).test(near)) err(where, `uses ${a} before spelling it out ("…${plain.slice(Math.max(0, first - 25), first + 25).replace(/\n/g, ' ')}…")`)
  }
  const sections = heads.map((h, i) => ({ h, i })).filter((x) => x.h.level === 2).map(({ h, i }) => ({ anchor: h.anchor, title: h.title, words: wordsUnder(i) }))
  const full = { ...meta, body, checks, sections, words: countWords(body) }; return { ...full, hash: hash(full), revision: 1 }
}
/** The file a compiled lesson came from. Compiling it again gives the same lesson. */
export function lessonSource(l: S.Lesson): string {
  const { id, objective, title, order, minutes, goals, topics, related, references } = l; const yaml = (v: unknown) => stringify(v, { lineWidth: 0 })
  return `---\n${yaml({ id, objective, title, order, minutes, goals, topics, related, references })}---\n\n${l.body}\n\n\`\`\`checks\n${yaml(l.checks)}\`\`\`\n`
}
/** Links from a lesson to other pages. Separate, because it needs all lessons. */
export function lessonLinks(l: Pick<S.Lesson, 'id' | 'body' | 'related'>, ctx: Context, err: Report) {
  l.related.forEach((r) => { if (!ctx.anchors(r)) err(`lessons/${l.id}`, `related lesson ${r} does not exist`) })
  for (const m of l.body.matchAll(/\]\((\/[^)\s]*)\)/g)) { const to = m[1].match(/^\/lessons\/(.+)$/); if (to) lessonLink(ctx, err, `lessons/${l.id}`, to[1]); else if (!/^\/(practice|ports|risk|exams|labs|flashcards|acronyms|coverage)(\/|$)/.test(m[1])) err(`lessons/${l.id}`, `links to unknown page ${m[1]}`) }
}

// --- questions -------------------------------------------------------------------------------------------------------
export function checkQuestion(data: unknown, objective: string, where: string, ctx: Context, err: Report): S.Question | null {
  const r = check(S.Question, data, where, err); if (!r) return null; const q = { ...r, objective, hash: hash(r) }
  const w = `question ${q.id}`; const right = q.choices.filter((c) => c.correct)
  if (right.length !== q.select) err(w, `asks for ${q.select} but has ${right.length} correct choices`)
  if (q.select > 1 && !/\b(TWO|THREE|FOUR)\b/.test(q.stem)) err(w, 'must state how many answers to choose')
  if (!q.topics.some((t) => ctx.topics.get(t)?.objective === q.objective)) err(w, 'has no topic in its own objective'); q.topics.forEach((t) => topicRef(ctx, err, w, t))
  for (const c of q.choices) if (!c.correct && (!c.tempting || !c.when)) err(w, `choice ${c.id} needs "tempting" and "when"`)
  if (new Set(q.choices.map((c) => c.text.toLowerCase())).size !== q.choices.length) err(w, 'has duplicate choices')
  if (q.choices.some((c) => /\b(all|none) of the above\b/i.test(c.text))) err(w, 'uses "all/none of the above"')
  if (/\b(choice|option|answer) [A-F]\b/.test(JSON.stringify(q))) err(w, 'refers to a choice by letter, but choices are shuffled')
  if (!ctx.misconceptions.has(q.misconception)) err(w, `unknown misconception ${q.misconception}`); q.refs.forEach((r) => { if (!ctx.references.has(r)) err(w, `unknown reference ${r}`) }); lessonLink(ctx, err, w, q.lesson)
  plainText(err, w, { stem: q.stem, explanation: q.explanation, ...Object.fromEntries(q.clues.map((c, i) => [`clue ${i + 1}`, c])), ...Object.fromEntries(q.choices.flatMap((c) => [[`choice ${c.id}`, c.text], [`why ${c.id}`, c.why], [`tempting ${c.id}`, c.tempting], [`when ${c.id}`, c.when]])) })
  return q
}
const shingles = (s: string) => { const w = s.toLowerCase().match(/[a-z0-9]+/g) ?? []; return new Set(w.slice(0, -2).map((_, i) => w.slice(i, i + 3).join(' '))) }
export const fingerprint = (q: Pick<S.Question, 'scenario' | 'stem' | 'choices'>) => shingles(`${q.scenario ?? ''} ${q.stem} ${q.choices.map((c) => c.text).join(' ')}`)
export const similarity = (a: Set<string>, b: Set<string>) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n) }
export const TOO_SIMILAR = 0.45

// --- flashcards, practicals, acronyms --------------------------------------------------------------------------------
export function checkFlashcard(data: unknown, objective: string, where: string, ctx: Context, err: Report): S.Flashcard | null {
  const r = check(S.Flashcard, data, where, err); if (!r) return null; topicRef(ctx, err, `flashcard ${r.id}`, r.topic, objective); return { ...r, objective, hash: hash(r) }
}
export function checkPractical(data: unknown, where: string, ctx: Context, err: Report): S.Practical | null {
  const r = check(S.Practical, data, where, err); if (!r) return null; const p = { ...r, hash: hash(r) }
  const w = `practical ${p.id}`; p.topics.forEach((t) => topicRef(ctx, err, w, t)); p.lessons.forEach((l) => lessonLink(ctx, err, w, l)); if (p.diagram && !ctx.diagrams.has(p.diagram)) err(w, `unknown diagram ${p.diagram}`)
  // Outside guided mode only the instructions are visible, so they have to say how many answers to select.
  for (const t of p.tasks) if (t.kind === 'select' && !new RegExp(`\\b${['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'][t.choose]}\\b`).test(t.instructions)) err(w, `task ${t.id}: the instructions do not say how many to select`)
  plainText(err, w, { title: p.title, ...Object.fromEntries([...p.goals.map((g, i) => [`goal ${i + 1}`, g]), ...p.mistakes.map((m, i) => [`mistake ${i + 1}`, m])]) })
  for (const t of p.tasks) {
    plainText(err, `${w} ${t.id}`, { title: t.title, ...Object.fromEntries((t.kind === 'match' ? [...t.options.map((o) => [o.id, o.label]), ...t.items.map((i) => [i.id, i.text])] : t.kind === 'table' ? [...t.rows.map((r) => [r.id, r.label]), ...t.columns.flatMap((c) => c.options.map((o) => [`${c.id}/${o.id}`, o.label]))] : t.kind === 'order' ? t.items.map((i) => [i.id, i.text]) : t.options.map((o) => [o.id, o.text]))) })
    if (t.kind === 'match') { const o = new Set(t.options.map((x) => x.id)); t.items.forEach((i) => i.accept.forEach((a) => { if (!o.has(a)) err(w, `${t.id}/${i.id} accepts unknown ${a}`) })) }
    if (t.kind === 'table') for (const r of t.rows) for (const c of t.columns) { const o = new Set(c.options.map((x) => x.id)); if (!r.accept[c.id]) err(w, `${t.id}/${r.id} has no key for ${c.id}`); else r.accept[c.id].forEach((a) => { if (!o.has(a)) err(w, `${t.id}/${r.id}/${c.id} accepts unknown ${a}`) }) }
    if (t.kind === 'select' && t.options.filter((o) => o.correct).length !== t.choose) err(w, `${t.id} key does not match "choose"`)
  }
  return p
}
export function checkAcronym(data: unknown, where: string, ctx: Context, err: Report): S.AcronymEntry | null {
  const r = check(S.AcronymEntry, data, where, err); if (r && !ctx.acronyms.some((a) => a.id === r.id)) err('acronyms', `${r.id} is not in the official list`); return r
}

// Authored ids give the key away (choice "a", step "s1"), so the app only ever uses opaque ones. They stay stable across wording fixes.
export const opaque = (scope: string, id: string) => createHash('sha256').update(`${scope}:${id}`).digest('hex').slice(0, 6)
export const sealQuestion = (q: S.Question): S.Question => ({ ...q, choices: q.choices.map((c) => ({ ...c, id: opaque(q.id, c.id) })) })
export const sealPractical = (p: S.Practical): S.Practical => ({ ...p, tasks: p.tasks.map((t) => (t.kind === 'order' ? { ...t, items: t.items.map((i) => ({ ...i, id: opaque(`${p.id}/${t.id}`, i.id) })) } : t.kind === 'select' ? { ...t, options: t.options.map((o) => ({ ...o, id: opaque(`${p.id}/${t.id}`, o.id) })) } : t)) })
/** The authored form of a compiled question: choice ids a to f again. */
export function openQuestion(sealed: S.Question): z.input<typeof S.Question> {
  const q = omit(sealed, 'objective', 'hash'); return { ...q, choices: q.choices.map((c) => ({ ...c, id: [...'abcdef'].find((l) => opaque(q.id, l) === c.id)! })) }
}
/** The authored form of a compiled practical. `ids` holds the authored ids of ordering and selection tasks, from the build. */
export function openPractical(sealed: S.Practical, ids: Record<string, string[]>): z.input<typeof S.Practical> {
  const p = omit(sealed, 'hash'); const back = (task: string, id: string) => (ids[`${p.id}/${task}`] ?? []).find((x) => opaque(`${p.id}/${task}`, x) === id) ?? id
  return { ...p, tasks: p.tasks.map((t) => (t.kind === 'order' ? { ...t, items: t.items.map((i) => ({ ...i, id: back(t.id, i.id) })) } : t.kind === 'select' ? { ...t, options: t.options.map((o) => ({ ...o, id: back(t.id, o.id) })) } : t)) }
}
