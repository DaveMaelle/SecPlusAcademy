import 'server-only'
import type { Ref } from '@/lib/tutor/modes'
import { acronymEntries, flashcards, lessonById, lessons, manifest, misconceptionById, misconceptions, practicals, questionById, topicById } from './content'
import { linkedParts, partAt, type Part } from './docs'

export type Look = { title: string; section: { title: string; href: string } | null; simple: { front: string; back: string }[]; wrong: { label: string; remedy: string }[]; words: { acronym: string; expansion: string; definition: string }[]; more: { title: string; href: string }[]; before: { title: string; href: string }[]; practice: { label: string; href: string }[] }
const link = (p: Part) => ({ title: `${p.lesson.title}: ${p.title}`, href: `/lessons/${p.lesson.id}#${p.anchor}` })
const bare = (s: string) => s.replace(/\*\*|`/g, '')
const names = new Map(manifest.acronyms.map((a) => [a.id, a]))
/** The same idea from other places in the checked content: cards, misconceptions, acronyms, other lessons. Works without AI and without cost. */
export function look(ref: Ref): Look | null {
  const q = ref.kind === 'question' ? questionById.get(ref.id) : undefined; const p = ref.kind === 'section' ? partAt(`${ref.lesson}#${ref.anchor}`) : q ? partAt(q.lesson) : null; if (!p) return null
  const here = Object.entries(p.lesson.topics).filter(([, a]) => p.anchors.includes(a)).map(([t]) => t); const own = here.length || q ? here : Object.keys(p.lesson.topics); // an introduction or a summary belongs to the whole lesson
  const ts = [...new Set([...(q?.topics ?? []), ...own])]; const cards = flashcards.filter((c) => ts.includes(c.topic)).sort((a, b) => ts.indexOf(a.topic) - ts.indexOf(b.topic))
  const mis = [...new Set([...(q ? [misconceptionById.get(q.misconception)] : []), ...misconceptions.filter((m) => { const [l, a] = m.lesson.split('#'); return l === p.lesson.id && (!a || !here.length || p.anchors.includes(a)) })])].filter((m) => !!m)
  const text = `${p.text} ${q?.stem ?? ''} ${q?.scenario ?? ''}`; const words = acronymEntries.flatMap((e) => { const a = names.get(e.id); return a && a.acronym.length > 1 && new RegExp(`(?<![\\w-])${a.acronym.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![\\w-])`).test(text) ? [{ acronym: a.acronym, expansion: a.officialExpansion, definition: e.definition, id: e.id }] : [] }).filter((w, _, all) => all.filter((x) => x.acronym === w.acronym).length === 1)
  const same = lessons.filter((l) => l.objective === p.lesson.objective); const earlier = same.slice(0, same.indexOf(p.lesson)); const related = p.lesson.related.map((r) => lessonById.get(r)).filter((l) => !!l)
  const labs = practicals.filter((x) => x.topics.some((t) => ts.includes(t))).slice(0, 2)
  return { title: q ? q.stem : p.title, section: link(p), simple: cards.slice(0, 5).map((c) => ({ front: bare(c.front), back: bare(c.back) })), wrong: mis.slice(0, 3).map((m) => ({ label: m.label, remedy: m.remedy })), words: words.slice(0, 8).map((w) => ({ acronym: w.acronym, expansion: w.expansion, definition: w.definition })),
    more: linkedParts(p, 4).map(link), before: [...new Set([...earlier, ...related])].slice(0, 5).map((l) => ({ title: l.title, href: `/lessons/${l.id}` })),
    practice: [...(ts[0] ? [{ label: `Practice questions about "${topicById.get(ts[0])!.title}"`, href: `/practice?topic=${encodeURIComponent(ts[0])}` }] : []), ...labs.map((x) => ({ label: `${x.kind === 'lab' ? 'Lab' : 'PBQ'}: ${x.title}`, href: `/labs/${x.id}` }))] }
}
