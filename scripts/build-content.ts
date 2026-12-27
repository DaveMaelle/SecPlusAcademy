// Validates everything in /content against the official manifest and compiles it to src/generated/*.json.
// Any error stops the build, so broken or incomplete content cannot be deployed. Rules: CONTENT_STANDARDS.md, QUESTION_STANDARDS.md.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import type { z } from 'zod'
import * as R from '../src/lib/content/rules'
import * as S from '../src/lib/content/schema'
import { coverage } from '../src/lib/engine/coverage'

const root = path.resolve(import.meta.dirname, '..'); const dir = (...p: string[]) => path.join(root, 'content', ...p)
const errors: string[] = []; const warnings: string[] = []
const err = (w: string, m: string) => errors.push(`${w}: ${m}`)
const files = (d: string, ext: string) => (existsSync(dir(d)) ? readdirSync(dir(d)).filter((f) => f.endsWith(ext)).sort() : [])
const yaml = (...p: string[]) => parse(readFileSync(dir(...p), 'utf8'))
const check = <T extends z.ZodType>(schema: T, data: unknown, where: string) => R.check(schema, data, where, err)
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

// --- single items: rules in src/lib/content/rules.ts -----------------------------------------------------------------
const anchors = new Map<string, Set<string>>(); const list = <T>(xs: (T | null)[]) => xs.filter((x): x is T => x !== null)
const ctx: R.Context = { topics, references: refIds, misconceptions: misIds, diagrams: diaIds, acronyms: manifest.acronyms, anchors: (id) => anchors.get(id) ?? null }
const lessons = list(files('lessons', '.md').map((f) => { const l = R.compileLesson(readFileSync(dir('lessons', f), 'utf8'), `lessons/${f}`, ctx, err); if (l && `${l.id}.md` !== f) err(`lessons/${f}`, `file name must match id ${l.id}`); return l }))
lessons.sort((a, b) => a.objective.localeCompare(b.objective) || a.order - b.order); unique(lessons, 'lessons'); lessons.forEach((l) => anchors.set(l.id, R.anchorsIn(l.body)))
lessons.forEach((l) => R.lessonLinks(l, ctx, err)); misconceptions.forEach((m) => R.lessonLink(ctx, err, `misconception ${m.id}`, m.lesson))
const objectiveOf = (f: string) => f.replace(/(-[a-z])?\.yaml$/, '')
const questions = files('questions', '.yaml').flatMap((f) => list((yaml('questions', f) as unknown[]).map((q, i) => R.checkQuestion(q, objectiveOf(f), `questions/${f} #${i + 1} ${(q as { id?: string }).id ?? ''}`, ctx, err)))); unique(questions, 'questions')
const flashcards = files('flashcards', '.yaml').flatMap((f) => list((yaml('flashcards', f) as unknown[]).map((c, i) => R.checkFlashcard(c, objectiveOf(f), `flashcards/${f} #${i + 1}`, ctx, err)))); unique(flashcards, 'flashcards')
const practicals = list(files('practicals', '.yaml').map((f) => R.checkPractical(yaml('practicals', f), `practicals/${f}`, ctx, err))); unique(practicals, 'practicals')
const acronymEntries = list((yaml('acronyms.yaml') as unknown[]).map((r, i) => R.checkAcronym(r, `acronyms[${i}]`, ctx, err))); unique(acronymEntries, 'acronyms')

// --- the bank as a whole ---------------------------------------------------------------------------------------------
const claimed = new Map<string, string>(); for (const l of lessons) for (const t of Object.keys(l.topics)) { if (claimed.has(t)) err(`lessons/${l.id}`, `${t} is already taught in ${claimed.get(t)}`); claimed.set(t, l.id) }
const sh = questions.map(R.fingerprint)
for (let i = 0; i < sh.length; i++) for (let j = i + 1; j < sh.length; j++) { const sim = R.similarity(sh[i], sh[j]); if (sim > R.TOO_SIMILAR) err('questions', `${questions[i].id} and ${questions[j].id} are near-duplicates (${Math.round(sim * 100)}%)`) }
const longest = questions.filter((q) => q.select === 1).filter((q) => { const c = q.choices.find((x) => x.correct); return c && q.choices.every((o) => o === c || o.text.length < c.text.length) }).length
const singles = questions.filter((q) => q.select === 1).length; if (singles >= 20 && longest / singles > 0.4) err('questions', `the correct choice is the longest in ${longest}/${singles}: a test-taker could guess by length`)
const fronts = new Set<string>(); for (const c of flashcards) { const k = c.front.toLowerCase(); if (fronts.has(k)) err(`flashcard ${c.id}`, 'repeats another card'); fronts.add(k) }
const usedDiagrams = new Set([...lessons.flatMap((l) => [...l.body.matchAll(/^::diagram\{#([\w.-]+)\}/gm)].map((x) => x[1])), ...practicals.map((p) => p.diagram)]); diagrams.forEach((d) => { if (!usedDiagrams.has(d.id)) warnings.push(`diagram ${d.id} is not used`) })

if (errors.length) { console.error(`\n✗ ${errors.length} content error(s)\n${errors.map((e) => `  - ${e}`).join('\n')}\n`); process.exit(1) }

// Only the editor needs these: the authored ids that the opaque ones were made from.
const practicalIds = Object.fromEntries(practicals.flatMap((p) => p.tasks.flatMap((t) => (t.kind === 'order' ? [[`${p.id}/${t.id}`, t.items.map((i) => i.id)]] : t.kind === 'select' ? [[`${p.id}/${t.id}`, t.options.map((o) => o.id)]] : []))))
const out = { manifest, lessons, diagrams, questions: questions.map(R.sealQuestion), flashcards, practicals: practicals.map(R.sealPractical), references, misconceptions, termNotes, acronymEntries, protocols, portDrills }
const reviews = existsSync(dir('reviews.yaml')) ? ((yaml('reviews.yaml') ?? {}) as Record<string, { reviewer: string; date: string }>) : {}
const cov = coverage({ ...out, reviews }); const contentHash = R.hash(out)
mkdirSync(path.join(root, 'src/generated'), { recursive: true })
for (const [k, v] of Object.entries({ ...out, coverage: cov, reviews, practicalIds, release: { hash: contentHash } })) writeFileSync(path.join(root, 'src/generated', `${k}.json`), JSON.stringify(v))

const t = cov.totals; const pct = (a: number, b: number) => `${a} / ${b} (${Math.round((100 * a) / b)}%)`
writeFileSync(path.join(root, 'CONTENT_COVERAGE.md'), `# Content coverage

Generated by \`npm run content\`. Do not edit by hand. Compared against ${manifest.source.title} v${manifest.source.version}.

A topic counts as *taught* only when a lesson section explains it in at least ${R.minTopicWords} words; a title alone never counts. **Complete** also needs a human technical review recorded in \`content/reviews.yaml\`.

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
