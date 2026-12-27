import 'server-only'
import GithubSlugger from 'github-slugger'
import { retriever } from '@/lib/engine/retrieve'
import type { Doc } from '@/lib/engine/search'
import type * as S from '@/lib/content/schema'
import { acronymEntries, lessonById, lessons, manifest, practicals, protocols, release, topics } from './content'

export const plain = (s: string) => s.replace(/^::+.*$/gm, ' ').replace(/[*_`|#>]/g, ' ').replace(/\]\([^)]*\)/g, ' ').replace(/\[/g, '').replace(/-{3,}/g, ' ').replace(/\s+/g, ' ')
/** The first sentences of a section, without tables, lists and code. */
export function opening(text: string, max = 420): string { const p = text.replace(/^```[\s\S]*?^```/gm, '').split(/\n{2,}/).map((x) => x.trim()).filter((x) => x && !/^(\||#|:|-|\*\s|\d+\.|\$)/.test(x)).join(' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/\s+/g, ' '); return p.length > max ? `${p.slice(0, max).replace(/\s\S*$/, '')} …` : p }
const headingText = (line: string) => line.replace(/[*_`]/g, '')
/** What the search page looks through. Practice questions are left out on purpose. Built again when a correction changes the content. */
let docs: Doc[] | undefined; let made = ''
export function index(): Doc[] {
  if (docs && made === release.hash) return docs; made = release.hash; const entries = new Map(acronymEntries.map((e) => [e.id, e])); const taught = new Set(lessons.flatMap((l) => Object.keys(l.topics)))
  docs = [...lessons.flatMap((l) => { const s = new GithubSlugger(); return l.body.split(/^(?=##+ )/m).filter((x) => x.startsWith('##')).map((x) => { const t = headingText(x.match(/^##+ (.+)/)![1]); return { kind: 'Lesson', title: t, text: `${l.title}. ${plain(x.slice(x.indexOf('\n') + 1))}`, href: `/lessons/${l.id}#${s.slug(t)}`, objective: l.objective } }) }),
    ...topics.filter((t) => !taught.has(t.id)).map((t) => ({ kind: 'Topic, not written yet', title: t.title, text: `Objective ${t.objective}, topic ${t.number}.`, href: `/curriculum/${t.objective}`, objective: t.objective })), ...manifest.acronyms.map((a) => ({ kind: 'Acronym', title: a.acronym, text: `${a.officialExpansion}. ${entries.get(a.id)?.definition ?? ''}`, href: '/acronyms' })), ...protocols.map((p) => ({ kind: 'Protocol', title: `${p.name}${p.ports.length ? ` (${[...new Set(p.ports.map((x) => `${x.transport} ${x.port}`))].join(', ')})` : ''}`, text: `${p.full}. ${p.purpose} ${p.protection}`, href: `/ports?q=${encodeURIComponent(p.name.split(' ')[0])}` })),
    ...practicals.map((p) => ({ kind: p.kind === 'lab' ? 'Lab' : 'PBQ', title: p.title, text: p.goals.join('. '), href: `/labs/${p.id}`, objective: p.objective }))]; return docs
}
/** A main section of a lesson: everything under one second-level heading, with the anchors inside it. */
export type Part = { lesson: S.Lesson; anchor: string; title: string; text: string; anchors: string[] }
export function parts(l: S.Lesson): Part[] {
  const s = new GithubSlugger(); let fence = false; const out: Part[] = []
  for (const line of l.body.split('\n')) {
    if (/^```/.test(line)) fence = !fence; const h = !fence && line.match(/^(##+) (.+)$/)
    if (h) { const title = headingText(h[2]); const anchor = s.slug(title); if (h[1] === '##') { out.push({ lesson: l, anchor, title, text: '', anchors: [anchor] }); continue } out.at(-1)?.anchors.push(anchor) }
    const p = out.at(-1); if (p) p.text += `${line}\n`
  }
  return out
}
/** The section that a reference such as "1.2-aaa#radius" points into. */
export function partAt(ref: string): Part | null { const [id, a] = ref.split('#'); const l = lessonById.get(id); return (l && parts(l).find((p) => p.anchors.includes(a))) ?? null }
const SKIP = /^(lesson summary|exam focus)/i; const GENERAL = /^(why this matters|worked examples)/i
/** Every main section once, with the links between them. Built again when a correction changes the content. */
let cache: { hash: string; all: Part[]; find: ReturnType<typeof retriever<Part>>; from: Map<string, Part[]> } | undefined; const key = (p: Part) => `${p.lesson.id}#${p.anchor}`
function built() {
  if (cache?.hash === release.hash) return cache; const all = lessons.flatMap(parts).filter((p) => !SKIP.test(p.title)); const from = new Map<string, Part[]>(); const at = new Map<string, Part>(all.flatMap((p) => p.anchors.map((a): [string, Part] => [`${p.lesson.id}#${a}`, p])))
  const full = new Map(manifest.acronyms.map((a) => [a.acronym, a.officialExpansion]))
  for (const p of all) for (const m of p.text.matchAll(/\]\(\/lessons\/([^)\s]+)\)/g)) { const to = at.get(m[1]); if (to && to !== p) { from.set(key(p), [...(from.get(key(p)) ?? []), to]); from.set(key(to), [...(from.get(key(to)) ?? []), p]) } }
  const find = retriever(all.map((p) => ({ item: p, heads: `${p.title} ${p.lesson.title} ${[...new Set(p.text.match(/\b[A-Z][A-Z0-9+]{1,7}\b/g) ?? [])].slice(0, 12).map((w) => full.get(w) ?? '').join(' ')}`, text: `${p.title} ${plain(p.text)}` }))); cache = { hash: release.hash, all, find, from }; return cache
}
/** Sections that the author linked with this one, then its neighbors in the lesson. */
export function linkedParts(p: Part, max: number): Part[] { const { all, from } = built(); const same = all.filter((x) => x.lesson.id === p.lesson.id); const i = same.findIndex((x) => x.anchor === p.anchor); return [...new Set([...(from.get(key(p)) ?? []), same[i + 1], same[i - 1]])].filter((x) => !!x && key(x) !== key(p)).slice(0, max) }
/** Sections that fit some words best. Sections of the lesson that is open count a little more, and introductions a little less. */
export const findParts = (words: string, max: number, open?: string): Part[] => built().find(words.slice(0, 4000), max, (p) => (p.lesson.id === open ? 1.25 : 1) * (GENERAL.test(p.title) ? 0.75 : 1))
