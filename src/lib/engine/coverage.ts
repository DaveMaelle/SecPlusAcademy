// Compares what is actually written with the official manifest. Content completion only: student mastery is a separate measure.
import type { Flashcard, Lesson, Manifest, Practical, Question, Reference, Status, Topic } from '../content/schema'

type Input = { manifest: Manifest; lessons: Lesson[]; questions: Question[]; flashcards: Flashcard[]; practicals: Practical[]; references: Reference[]; reviews: Record<string, { reviewer: string; date: string }> }
export type TopicCoverage = { id: string; number: string; title: string; depth: number; pdfPage: number; lesson: string | null; anchor: string | null; questions: number; flashcards: number; pbqs: number; labs: number }
export type ObjectiveCoverage = { id: string; domain: string; title: string; pdfPage: number; status: Status; topics: number; taught: number; missing: string[]; questions: number; flashcards: number; pbqs: number; labs: number; sourcesVerified: boolean; reviewed: string | null; rows: TopicCoverage[] }

export function coverage({ manifest, lessons, questions, flashcards, practicals, references, reviews }: Input) {
  const verified = new Set(references.filter((r) => r.verification === 'verified').map((r) => r.id))
  const objectives: ObjectiveCoverage[] = manifest.domains.flatMap((d) => d.objectives.map((o) => {
    const ls = lessons.filter((l) => l.objective === o.id); const rows: TopicCoverage[] = []; const under = (t: string, id: string) => t === id || t.startsWith(`${id}/`)
    const visit = (ts: Topic[]) => ts.forEach((t) => {
      const l = ls.find((x) => x.topics[t.id])
      const pr = practicals.filter((p) => p.topics.some((x) => under(x, t.id)))
      rows.push({ id: t.id, number: t.number, title: t.title, depth: t.depth, pdfPage: t.pdfPage, lesson: l?.id ?? null, anchor: l?.topics[t.id] ?? null, questions: questions.filter((q) => q.topics.some((x) => under(x, t.id))).length,
        flashcards: flashcards.filter((c) => under(c.topic, t.id)).length, pbqs: pr.filter((p) => p.kind === 'pbq').length, labs: pr.filter((p) => p.kind === 'lab').length }); visit(t.children)
    }); visit(o.topics)
    const taught = rows.filter((r) => r.lesson).length; const qs = questions.filter((q) => q.objective === o.id).length; const cs = flashcards.filter((c) => c.objective === o.id).length; const ps = practicals.filter((p) => p.objective === o.id)
    const sourcesVerified = ls.length > 0 && ls.every((l) => l.references.every((r) => verified.has(r))); const all = taught === rows.length
    // validated = every topic taught, tested by a question and a card, practised hands-on, and every source checked
    const validated = all && sourcesVerified && ps.length > 0 && rows.every((r) => r.questions > 0 && r.flashcards > 0); const rev = reviews[o.id]
    const status: Status = !taught ? 'not started' : !all ? 'drafted' : !validated ? 'implemented' : rev ? 'complete' : 'validated'
    return { id: o.id, domain: d.id, title: o.title, pdfPage: o.pdfPage, status, topics: rows.length, taught, missing: rows.filter((r) => !r.lesson).map((r) => r.title), questions: qs, flashcards: cs, pbqs: ps.filter((p) => p.kind === 'pbq').length, labs: ps.filter((p) => p.kind === 'lab').length, sourcesVerified, reviewed: rev ? `${rev.reviewer}, ${rev.date}` : null, rows }
  }))
  return { objectives, totals: { topics: objectives.reduce((s, o) => s + o.topics, 0), taught: objectives.reduce((s, o) => s + o.taught, 0), objectivesTaught: objectives.filter((o) => o.taught === o.topics).length } }
}
