// Validates everything in /content against the official manifest and compiles it to src/generated/*.json.
// Any error stops the build, so broken or incomplete content cannot be deployed. Rules: CONTENT_STANDARDS.md, QUESTION_STANDARDS.md.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import GithubSlugger from 'github-slugger'
import { parse } from 'yaml'
import type { z } from 'zod'
import * as S from '../src/lib/content/schema'
import { coverage } from '../src/lib/engine/coverage'

const root = path.resolve(import.meta.dirname, '..'); const dir = (...p: string[]) => path.join(root, 'content', ...p)
const errors: string[] = []; const warnings: string[] = []
const err = (w: string, m: string) => errors.push(`${w}: ${m}`)
const files = (d: string, ext: string) => (existsSync(dir(d)) ? readdirSync(dir(d)).filter((f) => f.endsWith(ext)).sort() : [])
const yaml = (...p: string[]) => parse(readFileSync(dir(...p), 'utf8'))
const hash = (o: unknown) => createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16)
function check<T extends z.ZodType>(schema: T, data: unknown, where: string): z.infer<T> | null {
  const r = schema.safeParse(data); if (r.success) return r.data
  for (const i of r.error.issues) err(where, `${i.path.join('.')}: ${i.message}`); return null
}
function unique(items: { id: string }[], kind: string) { const s = new Set<string>(); for (const i of items) { if (s.has(i.id)) err(kind, `duplicate id ${i.id}`); s.add(i.id) } return s }

const manifest = JSON.parse(readFileSync(path.join(root, 'CURRICULUM_MANIFEST.json'), 'utf8')) as S.Manifest
const topics = new Map<string, S.Topic & { objective: string }>()
const walk = (o: string, ts: S.Topic[]) => ts.forEach((t) => { topics.set(t.id, { ...t, objective: o }); walk(o, t.children) })
manifest.domains.forEach((d) => d.objectives.forEach((o) => walk(o.id, o.topics)))
if (manifest.domains.length !== 5 || manifest.domains.flatMap((d) => d.objectives).length !== 28 || topics.size !== manifest.counts.topics) err('manifest', 'does not match the 5 domains / 28 objectives / topic count')

const references = (yaml('references.yaml') as unknown[]).map((r, i) => check(S.Reference, r, `references[${i}]`)).filter((x) => x !== null)
const refIds = unique(references, 'references'); references.filter((r) => r.verification !== 'verified').forEach((r) => warnings.push(`reference ${r.id} is not verified`))
const misconceptions = (yaml('misconceptions.yaml') as unknown[]).map((r, i) => check(S.Misconception, r, `misconceptions[${i}]`)).filter((x) => x !== null)
const misIds = unique(misconceptions, 'misconceptions')
const termNotes = (yaml('terminology.yaml') as unknown[]).map((r, i) => check(S.TermNote, r, `terminology[${i}]`)).filter((x) => x !== null)
const acronymEntries = (yaml('acronyms.yaml') as unknown[]).map((r, i) => check(S.AcronymEntry, r, `acronyms[${i}]`)).filter((x) => x !== null)
unique(acronymEntries, 'acronyms'); const acrIds = new Set(manifest.acronyms.map((a) => a.id)); acronymEntries.forEach((a) => { if (!acrIds.has(a.id)) err('acronyms', `${a.id} is not in the official list`) })

const protocols = (yaml('protocols.yaml') as unknown[]).map((r, i) => check(S.Protocol, r, `protocols[${i}]`)).filter((x) => x !== null); unique(protocols, 'protocols')
for (const p of protocols) { if (!p.ports.length && !p.note) err(`protocol ${p.id}`, 'has no port, so a note must say why'); for (const x of p.ports) if (+x.port < 1 || +x.port > 65535) err(`protocol ${p.id}`, `port ${x.port} does not exist`) }
const portDrills = (yaml('port-drills.yaml') as unknown[]).map((r, i) => check(S.PortDrill, r, `port-drills[${i}]`)).filter((x) => x !== null); unique(portDrills, 'port-drills'); portDrills.forEach((d) => { if (d.options.filter((o) => o.ok).length !== 1) err(`port drill ${d.id}`, 'needs exactly one right answer') })

const diagrams = files('diagrams', '.yaml').map((f) => check(S.Diagram, yaml('diagrams', f), `diagrams/${f}`)).filter((x) => x !== null)
const diaIds = unique(diagrams, 'diagrams')
for (const d of diagrams) {
  for (const e of d.edges) if (e.label && !e.labelAt) err(`diagrams/${d.id}`, `edge ${e.id} has a label but no labelAt, so the label would not be drawn`)
  const ids = new Set([...d.zones, ...d.nodes, ...d.edges].map((x) => x.id)); const nodeIds = new Set(d.nodes.map((n) => n.id))
  for (const e of d.edges) if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) err(`diagram ${d.id}`, `edge ${e.id} has an unknown end`)
  for (const s of d.steps) for (const x of s.show) if (!ids.has(x)) err(`diagram ${d.id}`, `step "${s.title}" shows unknown ${x}`)
  for (const n of [...d.nodes, ...d.zones]) if (n.x < 0 || n.y < 0 || n.x + n.w > d.width || n.y + n.h > d.height) err(`diagram ${d.id}`, `${n.id} is outside the canvas`)
}

// --- lessons ---------------------------------------------------------------------------------------------------------
const countWords = (s: string) => (s.replace(/^```[\s\S]*?^```/gm, ' ').replace(/::+\w+(\{[^}]*\}|\[[^\]]*\])?/g, ' ').match(/[A-Za-z0-9][\w'’-]*/g) ?? []).length
const minTopicWords = 60; const lessons: S.Lesson[] = []; const usedDiagrams = new Set<string>()
for (const f of files('lessons', '.md')) {
  const where = `lessons/${f}`; const { data, content } = matter(readFileSync(dir('lessons', f), 'utf8')); const meta = check(S.LessonMeta, data, where); if (!meta) continue
  if (`${meta.id}.md` !== f) err(where, `file name must match id ${meta.id}`)
  const m = content.match(/^```checks\n([\s\S]*?)^```\s*$/m); if (!m) { err(where, 'no ```checks block'); continue }
  const checks = (parse(m[1]) as unknown[]).map((c, i) => check(S.Check, c, `${where} check ${i + 1}`)).filter((x) => x !== null)
  const body = content.replace(m[0], '').trim(); const slugger = new GithubSlugger(); const heads: { anchor: string; title: string; level: number; text: string }[] = []
  let fence = false
  for (const line of body.split('\n')) {
    if (/^```/.test(line)) fence = !fence; const h = !fence && line.match(/^(##+) (.+)$/)
    if (h) heads.push({ anchor: slugger.slug(h[2].replace(/[*_`]/g, '')), title: h[2].replace(/[*_`]/g, ''), level: h[1].length, text: '' }); else if (heads.length) heads[heads.length - 1].text += `${line}\n`
  }
  const wordsUnder = (i: number) => { let n = countWords(heads[i].text); for (let j = i + 1; j < heads.length && heads[j].level > heads[i].level; j++) n += countWords(heads[j].text); return n }
  for (const [t, a] of Object.entries(meta.topics)) {
    const topic = topics.get(t); if (!topic) { err(where, `unknown topic ${t}`); continue }
    if (topic.objective !== meta.objective) err(where, `${t} belongs to ${topic.objective}`)
    const i = heads.findIndex((h) => h.anchor === a); if (i < 0) err(where, `${t} points at missing heading #${a}`)
    else if (wordsUnder(i) < minTopicWords) err(where, `${t}: #${a} explains the topic in only ${wordsUnder(i)} words (minimum ${minTopicWords})`)
  }
  meta.references.forEach((r) => { if (!refIds.has(r)) err(where, `unknown reference ${r}`) })
  const has = (d: string) => (body.match(new RegExp(`^:::+${d}\\b`, 'gm')) ?? []).length
  const dia = [...body.matchAll(/^::diagram\{#([\w.-]+)\}/gm)].map((x) => x[1]); dia.forEach((d) => { usedDiagrams.add(d); if (!diaIds.has(d)) err(where, `unknown diagram ${d}`) })
  const need: [boolean, string][] = [[has('example') >= 2, 'at least 2 worked examples'], [has('exam') >= 1, 'an exam-focus block'], [has('misconception') >= 1, 'a misconception block'], [dia.length >= 1, 'a diagram'],
    [/^\|.+\|$/m.test(body), 'a comparison table'], [heads.some((h) => h.level === 2 && /^Lesson summary/.test(h.title)), 'a "Lesson summary" section'], [checks.some((c) => c.type === 'teach'), 'a teach-it-back exercise'],
    ...(['recall', 'concept', 'compare', 'scenario', 'apply'] as const).map((k) => [checks.some((c) => c.type !== 'teach' && c.kind === k), `a ${k} check`] as [boolean, string])]
  need.forEach(([ok, what]) => { if (!ok) err(where, `is missing ${what}`) })
  if ((body.match(/^:::+/gm) ?? []).length % 2) err(where, 'has an unclosed ::: block')
  // Beginner rule: an official acronym must be spelled out at or before its first use in the lesson.
  const plain = body.replace(/^::diagram.*$/gm, '').replace(/`[^`\n]*\bAV:[^`\n]*`/g, '') // in a CVSS vector, AV is the attack vector, not antivirus
    .replace(/\]\([^)]*\)/g, ']')
  for (const a of new Set(manifest.acronyms.map((x) => x.acronym).filter((x) => x.length > 1 && !['IP', 'TCP/IP', 'IM', 'AI', 'USB', 'GPS', 'ISO', 'NIST', 'IEEE', 'HTML', 'BASH', 'SMS'].includes(x)))) {
    const esc = a.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); const first = plain.search(new RegExp(`(?<![\\w-])${esc}s?(?![\\w-])`)); if (first < 0) continue
    const near = plain.slice(Math.max(0, first - 90), first + 130)
    if (!new RegExp(`\\(\\*{0,2}${esc}s?\\*{0,2}[),;:]|(?<![\\w-])\\*{0,2}${esc}s?\\*{0,2} \\(|${esc}s?\\*{0,2}[,:]? (stands for|means|is short for)`).test(near)) err(where, `uses ${a} before spelling it out ("…${plain.slice(Math.max(0, first - 25), first + 25).replace(/\n/g, ' ')}…")`)
  }
  const sections = heads.map((h, i) => ({ h, i })).filter((x) => x.h.level === 2).map(({ h, i }) => ({ anchor: h.anchor, title: h.title, words: wordsUnder(i) }))
  const full = { ...meta, body, checks, sections, words: countWords(body) }; lessons.push({ ...full, hash: hash(full), revision: 1 })
}
lessons.sort((a, b) => a.objective.localeCompare(b.objective) || a.order - b.order); const lessonIds = unique(lessons, 'lessons'); const claimed = new Map<string, string>()
for (const l of lessons) { l.related.forEach((r) => { if (!lessonIds.has(r)) err(`lessons/${l.id}`, `related lesson ${r} does not exist`) }); for (const t of Object.keys(l.topics)) { if (claimed.has(t)) err(`lessons/${l.id}`, `${t} is already taught in ${claimed.get(t)}`); claimed.set(t, l.id) } }
const anchorsOf = (id: string) => { const l = lessons.find((x) => x.id === id); if (!l) return null; const s = new GithubSlugger(); return new Set([...l.body.replace(/^```[\s\S]*?^```/gm, '').matchAll(/^##+ (.+)$/gm)].map((m) => s.slug(m[1].replace(/[*_`]/g, '')))) }
const lessonLink = (where: string, ref: string) => { const [id, a] = ref.split('#'); const as = anchorsOf(id); if (!as) err(where, `links to missing lesson ${id}`); else if (a && !as.has(a)) err(where, `links to missing section ${ref}`) }
misconceptions.forEach((m) => lessonLink(`misconception ${m.id}`, m.lesson))
for (const l of lessons) for (const m of l.body.matchAll(/\]\((\/[^)\s]*)\)/g)) { const to = m[1].match(/^\/lessons\/(.+)$/); if (to) lessonLink(`lessons/${l.id}`, to[1]); else if (!/^\/(practice|ports|risk|exams|labs|flashcards|acronyms|coverage)(\/|$)/.test(m[1])) err(`lessons/${l.id}`, `links to unknown page ${m[1]}`) }

// --- questions -------------------------------------------------------------------------------------------------------
const topicRef = (where: string, t: string, objective?: string) => { const x = topics.get(t); if (!x) err(where, `unknown topic ${t}`); else if (objective && x.objective !== objective) err(where, `${t} is not part of objective ${objective}`) }
const questions: S.Question[] = files('questions', '.yaml').flatMap((f) => { const objective = f.replace(/(-[a-z])?\.yaml$/, ''); return (yaml('questions', f) as unknown[]).map((q, i) => { const r = check(S.Question, q, `questions/${f} #${i + 1} ${(q as { id?: string }).id ?? ''}`); return r && { ...r, objective, hash: hash(r) } }).filter((x) => x !== null) })
unique(questions, 'questions')
for (const q of questions) {
  const w = `question ${q.id}`; const right = q.choices.filter((c) => c.correct)
  if (right.length !== q.select) err(w, `asks for ${q.select} but has ${right.length} correct choices`)
  if (q.select > 1 && !/\b(TWO|THREE|FOUR)\b/.test(q.stem)) err(w, 'must state how many answers to choose')
  if (!q.topics.some((t) => topics.get(t)?.objective === q.objective)) err(w, 'has no topic in its own objective'); q.topics.forEach((t) => topicRef(w, t))
  for (const c of q.choices) if (!c.correct && (!c.tempting || !c.when)) err(w, `choice ${c.id} needs "tempting" and "when"`)
  if (new Set(q.choices.map((c) => c.text.toLowerCase())).size !== q.choices.length) err(w, 'has duplicate choices')
  if (q.choices.some((c) => /\b(all|none) of the above\b/i.test(c.text))) err(w, 'uses "all/none of the above"')
  if (/\b(choice|option|answer) [A-F]\b/.test(JSON.stringify(q))) err(w, 'refers to a choice by letter, but choices are shuffled')
  if (!misIds.has(q.misconception)) err(w, `unknown misconception ${q.misconception}`); q.refs.forEach((r) => { if (!refIds.has(r)) err(w, `unknown reference ${r}`) }); lessonLink(w, q.lesson)
}
// These fields are shown as plain text, so Markdown in them would appear as stray characters.
const plainText = (w: string, o: Record<string, string | undefined>) => Object.entries(o).forEach(([k, v]) => { if (v && /\*\*|`/.test(v)) err(w, `${k} is shown as plain text, but contains Markdown`) })
for (const q of questions) plainText(`question ${q.id}`, { stem: q.stem, explanation: q.explanation, ...Object.fromEntries(q.clues.map((c, i) => [`clue ${i + 1}`, c])), ...Object.fromEntries(q.choices.flatMap((c) => [[`choice ${c.id}`, c.text], [`why ${c.id}`, c.why], [`tempting ${c.id}`, c.tempting], [`when ${c.id}`, c.when]])) })
const shingles = (s: string) => { const w = s.toLowerCase().match(/[a-z0-9]+/g) ?? []; return new Set(w.slice(0, -2).map((_, i) => w.slice(i, i + 3).join(' '))) }
const sh = questions.map((q) => shingles(`${q.scenario ?? ''} ${q.stem} ${q.choices.map((c) => c.text).join(' ')}`))
for (let i = 0; i < sh.length; i++) for (let j = i + 1; j < sh.length; j++) { let n = 0; for (const x of sh[i]) if (sh[j].has(x)) n++; const sim = n / (sh[i].size + sh[j].size - n); if (sim > 0.45) err('questions', `${questions[i].id} and ${questions[j].id} are near-duplicates (${Math.round(sim * 100)}%)`) }
const longest = questions.filter((q) => q.select === 1).filter((q) => { const c = q.choices.find((x) => x.correct); return c && q.choices.every((o) => o === c || o.text.length < c.text.length) }).length
const singles = questions.filter((q) => q.select === 1).length; if (singles >= 20 && longest / singles > 0.4) err('questions', `the correct choice is the longest in ${longest}/${singles}: a test-taker could guess by length`)

// --- flashcards and practicals ---------------------------------------------------------------------------------------
const flashcards: S.Flashcard[] = files('flashcards', '.yaml').flatMap((f) => { const objective = f.replace('.yaml', ''); return (yaml('flashcards', f) as unknown[]).map((c, i) => { const r = check(S.Flashcard, c, `flashcards/${f} #${i + 1}`); if (r) topicRef(`flashcard ${r.id}`, r.topic, objective); return r && { ...r, objective, hash: hash(r) } }).filter((x) => x !== null) })
unique(flashcards, 'flashcards'); const fronts = new Set<string>(); for (const c of flashcards) { const k = c.front.toLowerCase(); if (fronts.has(k)) err(`flashcard ${c.id}`, 'repeats another card'); fronts.add(k) }
const practicals: S.Practical[] = files('practicals', '.yaml').map((f) => { const r = check(S.Practical, yaml('practicals', f), `practicals/${f}`); return r && { ...r, hash: hash(r) } }).filter((x) => x !== null)
unique(practicals, 'practicals')
for (const p of practicals) {
  const w = `practical ${p.id}`; p.topics.forEach((t) => topicRef(w, t)); p.lessons.forEach((l) => lessonLink(w, l)); if (p.diagram) { usedDiagrams.add(p.diagram); if (!diaIds.has(p.diagram)) err(w, `unknown diagram ${p.diagram}`) }
  // Outside guided mode only the instructions are visible, so they have to say how many answers to select.
  for (const t of p.tasks) if (t.kind === 'select' && !new RegExp(`\\b${['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'][t.choose]}\\b`).test(t.instructions)) err(w, `task ${t.id}: the instructions do not say how many to select`)
  plainText(w, { title: p.title, ...Object.fromEntries([...p.goals.map((g, i) => [`goal ${i + 1}`, g]), ...p.mistakes.map((m, i) => [`mistake ${i + 1}`, m])]) })
  for (const t of p.tasks) {
    plainText(`${w} ${t.id}`, { title: t.title, ...Object.fromEntries((t.kind === 'match' ? [...t.options.map((o) => [o.id, o.label]), ...t.items.map((i) => [i.id, i.text])] : t.kind === 'table' ? [...t.rows.map((r) => [r.id, r.label]), ...t.columns.flatMap((c) => c.options.map((o) => [`${c.id}/${o.id}`, o.label]))] : t.kind === 'order' ? t.items.map((i) => [i.id, i.text]) : t.options.map((o) => [o.id, o.text]))) })
    if (t.kind === 'match') { const o = new Set(t.options.map((x) => x.id)); t.items.forEach((i) => i.accept.forEach((a) => { if (!o.has(a)) err(w, `${t.id}/${i.id} accepts unknown ${a}`) })) }
    if (t.kind === 'table') for (const r of t.rows) for (const c of t.columns) { const o = new Set(c.options.map((x) => x.id)); if (!r.accept[c.id]) err(w, `${t.id}/${r.id} has no key for ${c.id}`); else r.accept[c.id].forEach((a) => { if (!o.has(a)) err(w, `${t.id}/${r.id}/${c.id} accepts unknown ${a}`) }) }
    if (t.kind === 'select' && t.options.filter((o) => o.correct).length !== t.choose) err(w, `${t.id} key does not match "choose"`)
  }
}
diagrams.forEach((d) => { if (!usedDiagrams.has(d.id)) warnings.push(`diagram ${d.id} is not used`) })

// Authored ids give the key away (choice "a", step "s1"), so replace them with opaque ones that stay stable across wording fixes.
const opaque = (scope: string, id: string) => createHash('sha256').update(`${scope}:${id}`).digest('hex').slice(0, 6)
questions.forEach((q) => q.choices.forEach((c) => { c.id = opaque(q.id, c.id) }))
practicals.forEach((p) => p.tasks.forEach((t) => {
  if (t.kind === 'order') t.items.forEach((i) => { i.id = opaque(`${p.id}/${t.id}`, i.id) })
  if (t.kind === 'select') t.options.forEach((o) => { o.id = opaque(`${p.id}/${t.id}`, o.id) })
}))

if (errors.length) { console.error(`\n✗ ${errors.length} content error(s)\n${errors.map((e) => `  - ${e}`).join('\n')}\n`); process.exit(1) }

const out = { manifest, lessons, diagrams, questions, flashcards, practicals, references, misconceptions, termNotes, acronymEntries, protocols, portDrills }
const reviews = existsSync(dir('reviews.yaml')) ? ((yaml('reviews.yaml') ?? {}) as Record<string, { reviewer: string; date: string }>) : {}
const cov = coverage({ ...out, reviews }); const contentHash = hash(out)
mkdirSync(path.join(root, 'src/generated'), { recursive: true })
for (const [k, v] of Object.entries({ ...out, coverage: cov, release: { hash: contentHash } })) writeFileSync(path.join(root, 'src/generated', `${k}.json`), JSON.stringify(v))

const t = cov.totals; const pct = (a: number, b: number) => `${a} / ${b} (${Math.round((100 * a) / b)}%)`
writeFileSync(path.join(root, 'CONTENT_COVERAGE.md'), `# Content coverage

Generated by \`npm run content\`. Do not edit by hand. Compared against ${manifest.source.title} v${manifest.source.version}.

A topic counts as *taught* only when a lesson section explains it in at least ${minTopicWords} words; a title alone never counts. **Complete** also needs a human technical review recorded in \`content/reviews.yaml\`.

| Measure | Now |
|---|---|
| Topics taught | ${pct(t.taught, t.topics)} |
| Objectives with every topic taught | ${pct(t.objectivesTaught, 28)} |
| Lessons | ${lessons.length} (${lessons.reduce((s, l) => s + l.words, 0).toLocaleString('en-US')} words) |
| Practice questions | ${pct(questions.length, 2000)} |
| Flashcards | ${pct(flashcards.length, 800)} |
| Performance-based questions | ${pct(practicals.filter((p) => p.kind === 'pbq').length, 100)} |
| Laboratories | ${pct(practicals.filter((p) => p.kind === 'lab').length, 50)} |
| Acronyms listed with official expansion | ${pct(manifest.acronyms.length, manifest.acronyms.length)} |
| Acronyms with a full encyclopedia entry | ${pct(acronymEntries.length, manifest.acronyms.length)} |

| Objective | PDF page | Status | Topics taught | Questions | Cards | PBQs | Labs |
|---|---|---|---|---|---|---|---|
${cov.objectives.map((o) => `| ${o.id} ${o.title} | ${o.pdfPage} | ${o.status} | ${o.taught}/${o.topics} | ${o.questions} | ${o.flashcards} | ${o.pbqs} | ${o.labs} |`).join('\n')}

## Topics not taught yet

${cov.objectives.filter((o) => o.missing.length).map((o) => `**${o.id}** (${o.missing.length}): ${o.taught ? o.missing.join('; ') : 'all topics'}`).join('\n\n')}
`)
warnings.forEach((w) => console.warn(`  ! ${w}`))
console.log(`✓ content ${contentHash}: ${lessons.length} lessons, ${questions.length} questions, ${flashcards.length} cards, ${practicals.length} practicals, ${t.taught}/${t.topics} topics taught`)
