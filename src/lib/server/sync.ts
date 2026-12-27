import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { refreshCorrections } from './corrections'
import { corrected, flashcards, lessons, manifest, practicals, questions, references, release, topics } from './content'

let verified = '' // per server instance: once the database matches this build there is no need to ask again

function payload() {
  const exam = manifest.source.exam
  return {
    exam_versions: [{ code: exam, title: manifest.source.title, version: manifest.source.version, source_sha256: manifest.source.sha256, max_questions: manifest.exam.maxQuestions, minutes: manifest.exam.minutes, is_active: true }],
    domains: manifest.domains.map((d) => ({ id: d.id, exam_code: exam, title: d.title, weight_percent: d.weightPercent, pdf_page: d.pdfPage })),
    objectives: manifest.domains.flatMap((d) => d.objectives.map((o) => ({ id: o.id, domain_id: d.id, title: o.title, pdf_page: o.pdfPage }))),
    topics: topics.map((t) => ({ id: t.id, objective_id: t.objective, parent_id: t.parents.at(-1) ?? null, number: t.number, title: t.title, official_text: t.officialText, depth: t.depth, pdf_page: t.pdfPage })),
    source_references: references.map((r) => ({ id: r.id, title: r.title, publisher: r.publisher, url: r.url, published: r.published ?? null, verification: r.verification, verified_on: r.verified_on ?? null })),
    lessons: lessons.map((l) => ({ id: l.id, objective_id: l.objective, title: l.title, position: l.order, minutes: l.minutes, status: 'implemented', content_hash: l.hash, markdown: l.body, revision: l.revision, retired: false })),
    lesson_sections: lessons.flatMap((l) => l.sections.map((s, i) => ({ lesson_id: l.id, anchor: s.anchor, title: s.title, position: i + 1 }))),
    lesson_topics: lessons.flatMap((l) => Object.entries(l.topics).map(([topic_id, anchor]) => ({ lesson_id: l.id, topic_id, anchor }))),
    lesson_references: lessons.flatMap((l) => l.references.map((reference_id) => ({ lesson_id: l.id, reference_id }))),
    content_revisions: [...lessons.map((l) => ({ kind: 'lesson', content_id: l.id, content_hash: l.hash, body: { title: l.title, body: l.body } })), ...questions.map((q) => ({ kind: 'question', content_id: q.id, content_hash: q.hash, body: q })),
      ...practicals.map((p) => ({ kind: 'practical', content_id: p.id, content_hash: p.hash, body: p }))],
    questions: questions.map((q) => ({ id: q.id, objective_id: q.objective, kind: q.select > 1 ? 'multi' : 'single', style: q.style, difficulty: q.difficulty, scenario: q.scenario ?? null, stem: q.stem, select_count: q.select, seconds: q.seconds, misconception: q.misconception, review_status: 'author-checked', content_hash: q.hash, retired: false })),
    question_choices: questions.flatMap((q) => q.choices.map((c) => ({ question_id: q.id, id: c.id, body: c.text }))),
    question_topics: questions.flatMap((q) => q.topics.map((topic_id) => ({ question_id: q.id, topic_id }))),
    question_answer_keys: questions.flatMap((q) => q.choices.map((c) => ({ question_id: q.id, choice_id: c.id, is_correct: c.correct, why: c.why, tempting: c.tempting ?? null, correct_when: c.when ?? null }))),
    question_explanations: questions.map((q) => ({ question_id: q.id, explanation: q.explanation, clues: q.clues })),
    practicals: practicals.map((p) => ({ id: p.id, kind: p.kind, objective_id: p.objective, title: p.title, difficulty: p.difficulty, minutes: p.minutes, max_points: p.tasks.reduce((s, t) => s + t.points, 0), content_hash: p.hash, retired: false })),
    practical_topics: practicals.flatMap((p) => p.topics.map((topic_id) => ({ practical_id: p.id, topic_id }))),
    practical_scoring: practicals.flatMap((p) => p.tasks.map((t) => ({ practical_id: p.id, task_id: t.id, points: t.points, rubric: t }))),
    flashcards: flashcards.map((c) => ({ id: c.id, objective_id: c.objective, topic_id: c.topic, kind: c.kind, front: c.front, back: c.back, content_hash: c.hash, retired: false })),
  }
}

type Part = Record<string, unknown[]>
/** The content is over 12 MB, so it goes in several requests. The first one has every row that others refer to. The last one repeats the main rows, because each request marks everything as retired that it does not contain. */
function parts(revisions: 'all' | 'corrected'): Part[] {
  const p = payload() as Part; const pick = (...names: string[]) => Object.fromEntries(names.map((n) => [n, p[n]])); const main = ['lessons', 'questions', 'practicals', 'flashcards']; const answers = Object.keys(p).filter((n) => n.startsWith('question_'))
  const versions: unknown[][] = [[]]; let size = 0
  for (const r of p.content_revisions as { kind: string; content_id: string }[]) { if (revisions === 'corrected' && !corrected.has(`${r.kind}/${r.content_id}`)) continue; const n = JSON.stringify(r).length; if (size + n > 1_500_000) { versions.push([]); size = 0 } versions.at(-1)!.push(r); size += n }
  return [pick(...Object.keys(p).filter((n) => !answers.includes(n) && !/^(content_revisions|practical_)/.test(n))), pick(...answers), { ...pick('practical_topics', 'practical_scoring'), content_revisions: versions[0] }, ...versions.slice(1).map((v) => ({ content_revisions: v })), pick(...main)]
}
/** A release is stored as build, build.corrections, or either of them with #part while it is being published. */
const build = (hash: string) => hash.split(/[.#]/)[0]; let running: Promise<'published' | 'behind'> | null = null
async function publish(supabase: SupabaseClient, target: string, stored: string | undefined): Promise<'published' | 'behind'> {
  const list = parts(stored && !stored.includes('#') && build(stored) === build(target) ? 'corrected' : 'all')
  for (const [i, p] of list.entries()) { const r = await supabase.rpc('sync_content', { p_hash: i + 1 < list.length ? `${target}#${i + 1}` : target, p }); if (r.error) { console.error('content sync:', `part ${i + 1} of ${list.length}`, r.error.code, r.error.message); return 'behind' } }
  verified = target; return 'published'
}
/** After a deployment or a correction, brings the database's copy of the content up to date using the owner's own session. */
export async function ensureContent(supabase: SupabaseClient, now = false): Promise<'current' | 'published' | 'behind'> {
  await refreshCorrections(supabase, now); const target = release.hash; if (verified === target) return 'current'
  const latest = await supabase.from('content_releases').select('content_hash').order('id', { ascending: false }).limit(1).maybeSingle(); const stored = latest.data?.content_hash as string | undefined
  // During a deployment, a server with the previous build may still be running. It must not put its older content back.
  if (!latest.error && (stored === target || (verified && stored && build(stored) !== build(target)))) { verified = target; return 'current' }
  if (running) { const r = await running; return r === 'behind' ? r : ensureContent(supabase) } // several requests arrive together after a deployment, and one of them is enough
  running = publish(supabase, target, stored); try { return await running } finally { running = null }
}
