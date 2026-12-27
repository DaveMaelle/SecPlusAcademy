import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parse } from 'yaml'
import { afterEach, describe, expect, it } from 'vitest'
import { checkFlashcard, checkQuestion, lessonSource, openPractical, openQuestion } from '@/lib/content/rules'
import type { Practical, Question } from '@/lib/content/schema'
import { changesOnly, flatten, lineDiff } from '@/lib/engine/diff'
import { acronymEntries, candidates, context, coverage, flashcards, hashOf, lessonById, lessons, manifest, practicalById, practicalIds, practicals, questionById, questions, release } from '@/lib/server/content'
import { apply as live, compile, correctionState, crossCheck, currentSource, type LiveRow } from '@/lib/server/corrections'
import { apply as intoGit, putEntry } from '../../scripts/apply-corrections'

const built = release.hash; const q0 = questions[0]; const raw = (id: string) => JSON.parse(currentSource('question', id)!.source) as ReturnType<typeof openQuestion>
const row = (kind: LiveRow['kind'], content_id: string, source: string, more: Partial<LiveRow> = {}): LiveRow => { const now = currentSource(kind, content_id); const objective = more.objective ?? now?.objective ?? '1.1'; const { item } = compile(kind, content_id, objective, source); return { id: `${kind}-${content_id}`, kind, content_id, objective, source, hidden: false, content_hash: item ? hashOf(item.item) : 'x', base_hash: now ? hashOf({ lesson: lessonById, question: questionById, practical: practicalById }[kind as 'lesson']?.get(content_id) ?? {}) : null, ...more } }
afterEach(() => live([]))

describe('source form', () => {
  it('compiles back to exactly the same item, for every item', () => {
    const none = (issues: string[], id: string) => expect(issues, id).toEqual([])
    for (const [kind, list] of [['lesson', lessons], ['question', questions], ['practical', practicals], ['flashcard', flashcards], ['acronym', acronymEntries]] as const) for (const x of list) { const s = currentSource(kind, x.id)!; const c = compile(kind, x.id, s.objective, s.source); none(c.issues, x.id); expect(hashOf(c.item!.item), x.id).toBe(hashOf(x)) }
  })
  it('gives practicals and questions their authored ids back', () => { expect(openQuestion(q0).choices.map((c) => c.id).join('')).toMatch(/^abcd?e?f?$/); const p = practicals.find((x) => x.tasks.some((t) => t.kind === 'order'))!; const t = openPractical(p, practicalIds).tasks.find((x) => x.kind === 'order')!; expect(t.kind === 'order' && t.items.every((i) => !/^[0-9a-f]{6}$/.test(i.id))).toBe(true) })
})
describe('checks', () => {
  const issues = (change: (q: ReturnType<typeof openQuestion>) => void) => { const q = raw(q0.id); change(q); return compile('question', q0.id, q0.objective, JSON.stringify(q)).issues.join('\n') }
  it.each<[string, (q: ReturnType<typeof openQuestion>) => void, RegExp]>([
    ['two right answers for a single choice', (q) => { q.choices.forEach((c) => { c.correct = true }) }, /asks for 1 but has 4 correct/], ['a wrong choice without reasons', (q) => { delete q.choices.find((c) => !c.correct)!.tempting }, /needs "tempting" and "when"/],
    ['an unknown source', (q) => { q.refs = ['made-up'] }, /unknown reference made-up/], ['a link to a missing section', (q) => { q.lesson = '1.1-control-types#nowhere' }, /links to missing section/], ['a topic of another objective only', (q) => { q.topics = ['5.6/phishing'] }, /no topic in its own objective|unknown topic/],
    ['Markdown in plain text', (q) => { q.stem = 'What is **this**?' }, /contains Markdown/], ['a reference to a letter', (q) => { q.explanation = `${q.explanation} So choice B is wrong.` }, /by letter/], ['a changed id', (q) => { q.id = 'q-9.9-001' }, /must stay q-/], ['an extra field', (q) => { (q as Record<string, unknown>).answer = 'a' }, /answer/],
  ])('refuses %s', (_, change, message) => { expect(issues(change)).toMatch(message) })
  it('accepts a harmless correction', () => { expect(issues((q) => { q.stem = `${q.stem} ` })).toBe('') })
  it('refuses a near-copy of another question, and a second card with the same front', () => {
    const copy = { ...raw(q0.id), id: 'own-1.1-copy' }; const c = compile('question', copy.id, q0.objective, JSON.stringify(copy)); expect(c.issues).toEqual([]); expect(crossCheck(c.item!)[0]).toContain(q0.id)
    const f = flashcards[0]; const g = compile('flashcard', 'own-card', f.objective, JSON.stringify({ id: 'own-card', topic: f.topic, kind: f.kind, front: f.front.toUpperCase(), back: 'Other' })); expect(crossCheck(g.item!)[0]).toContain(f.id)
  })
  it('refuses a lesson that drops an official topic, or a section that others link to', () => {
    const l = lessons.find((x) => questions.some((q) => q.lesson.startsWith(`${x.id}#`)))!; const linked = questions.find((q) => q.lesson.startsWith(`${l.id}#`))!.lesson.split('#')[1]
    const topic = Object.keys(l.topics)[0]; const less = structuredClone(l); delete less.topics[topic]; const a = compile('lesson', l.id, l.objective, lessonSource(less)); expect(crossCheck(a.item!).join()).toContain('no longer explains the official topic')
    const title = l.sections.find((s) => s.anchor === linked)?.title ?? ''; expect(title).not.toBe(''); const moved = lessonSource(l).replace(new RegExp(`^## .*${title.slice(0, 12).replace(/[^\w ]/g, '.')}.*$`, 'm'), '## Another heading'); const b = compile('lesson', l.id, l.objective, moved)
    expect([...b.issues, ...(b.item ? crossCheck(b.item) : [])].join()).toMatch(/has no section|missing heading|missing section/)
  })
  it('explains unreadable input instead of failing', () => { expect(compile('question', 'x', '1.1', '{').issues).toEqual(['is not readable']); expect(compile('lesson', 'x', '1.1', 'no front matter').issues[0]).toContain('---'); expect(compile('lesson', 'x', '1.1', '---\nid: [\n---\ntext').issues[0]).toContain('not readable'); expect(compile('practical', 'x', '1.1', 'null').item).toBeNull() })
})
describe('corrections on top of the build', () => {
  it('shows a corrected question everywhere, and the original again after it is withdrawn', () => {
    const before = q0.stem; const src = raw(q0.id); src.stem = 'Which of these controls is managerial, not operational?'; const n = questions.length; live([row('question', q0.id, JSON.stringify(src))])
    expect(questions[0].stem).toBe(src.stem); expect(questionById.get(q0.id)!.stem).toBe(src.stem); expect(questions).toHaveLength(n); expect(questions[0].choices.map((c) => c.id)).toEqual(q0.choices.map((c) => c.id)); expect(questions[0].hash).not.toBe(q0.hash); expect(release.hash).toMatch(new RegExp(`^${built}\\.[0-9a-f]{8}$`)); expect(correctionState(`question-${q0.id}`)!.state).toBe('live')
    live([]); expect(questionById.get(q0.id)!.stem).toBe(before); expect(release.hash).toBe(built)
  })
  it('adds a new question to the pool and to the coverage', () => {
    const src = { ...raw(q0.id), id: 'own-1.1-new' }; const n = candidates.length; const o = () => coverage.objectives.find((x) => x.id === '1.1')!.questions; const was = o(); live([row('question', src.id, JSON.stringify(src), { objective: '1.1', base_hash: null })]); expect(candidates).toHaveLength(n + 1); expect(o()).toBe(was + 1); live([]); expect(candidates).toHaveLength(n); expect(o()).toBe(was)
  })
  it('takes a hidden question out of use, but keeps it for the history', () => { live([row('question', q0.id, JSON.stringify(raw(q0.id)), { hidden: true })]); expect(candidates.some((c) => c.id === q0.id)).toBe(false); expect(questionById.get(q0.id)!.stem).toBe(q0.stem) })
  it('corrects lessons and practicals too, with stable ids', () => {
    const l = lessons[3]; const text = lessonSource(l).replace(/^goals:\n {2}- /m, 'goals:\n  - Really '); live([row('lesson', l.id, text)]); expect(lessonById.get(l.id)!.goals[0]).toMatch(/^Really /); expect(lessons.map((x) => x.id)).toContain(l.id); live([])
    const p = practicals.find((x) => x.tasks.some((t) => t.kind === 'order'))!; const s = JSON.parse(currentSource('practical', p.id)!.source) as Practical; s.title = 'Another title'; live([row('practical', p.id, JSON.stringify(s))]); const now = practicalById.get(p.id)!; expect(now.title).toBe('Another title'); expect(JSON.stringify(now.tasks)).toBe(JSON.stringify(p.tasks))
  })
  it('recognizes a correction that has become part of the app, one that is outdated, and one that no longer passes', () => {
    const src = raw(q0.id); src.stem = 'Which of these controls is managerial, not operational?'; const s = JSON.stringify(src); const bad = raw(questions[1].id); bad.refs = ['gone']
    live([row('question', q0.id, JSON.stringify(raw(q0.id)), { id: 'same' }), row('question', questions[1].id, JSON.stringify(bad), { id: 'bad' }), row('question', questions[2].id, JSON.stringify({ ...raw(questions[2].id), seconds: 61 }), { id: 'old', base_hash: 'older' })])
    expect(correctionState('same')!.state).toBe('merged'); expect(correctionState('bad')!.state).toBe('broken'); expect(correctionState('old')!.state).toBe('changed'); expect(questionById.get(questions[1].id)!.refs).not.toContain('gone'); expect(questionById.get(questions[2].id)!.seconds).toBe(61); expect(s).toContain('managerial')
  })
})
describe('merging corrections into Git', () => {
  const read = (root: string, ...f: string[]) => readFileSync(path.join(root, ...f), 'utf8')
  it('changes only the corrected entry, and the result has the same hash as the correction', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'content-')); try {
      cpSync('content', root, { recursive: true }); const src = raw(q0.id); src.stem = 'A corrected question?'; const card = { id: 'own-1.1-card', topic: flashcards[0].topic, kind: 'definition' as const, front: 'A new card?', back: 'Yes: "new".' }; const l = lessons[0]; const lesson = lessonSource(l).replace(/^minutes: .*/m, 'minutes: 99'); const gone = questions[1].id
      const item = (kind: string, id: string, source: string, hidden = false) => ({ kind, id, objective: '1.1', hidden, source, note: '' }); const at = readdirSync(path.join(root, 'questions')).find((f) => read(root, 'questions', f).includes(`- id: ${q0.id}\n`))!; const text = read(root, 'questions', at)
      intoGit(root, { format: 'security-plus-academy/corrections', version: 1, items: [item('question', q0.id, JSON.stringify(src)), item('question', gone, '{}', true), item('flashcard', card.id, JSON.stringify(card)), item('lesson', l.id, lesson)] })
      const list = parse(read(root, 'questions', at)) as Question[]; const err: string[] = []; const got = checkQuestion(list.find((x) => x.id === q0.id), '1.1', 'x', context, (_, m) => err.push(m))!; expect(err).toEqual([]); expect(got.hash).toBe(hashOf(compile('question', q0.id, '1.1', JSON.stringify(src)).item!.item)); expect(list.some((x) => x.id === gone)).toBe(false)
      const kept = text.slice(text.indexOf(`- id: ${questions[2].id}`)); expect(read(root, 'questions', at).endsWith(kept)).toBe(true); const cards = parse(read(root, 'flashcards', '1.1.yaml')) as unknown[]; expect(checkFlashcard(cards.at(-1), '1.1', 'x', context, (_, m) => err.push(m))!.back).toBe(card.back); expect(read(root, 'lessons', `${l.id}.md`)).toBe(lesson)
    } finally { rmSync(root, { recursive: true, force: true }) }
  })
  it('refuses a file of another kind, and ids that lead out of the folder', () => { expect(() => intoGit('/nowhere', { format: 'x' })).toThrow(); expect(() => intoGit('/nowhere', { format: 'security-plus-academy/corrections', version: 1, items: [{ kind: 'lesson', id: '../../etc/x', objective: '', hidden: true, source: '{}' }] })).toThrow() })
  it('keeps comments and spacing of the other entries', () => { const t = '# top\n- id: a\n  x: 1\n\n# about b\n- id: b\n  x: 2\n'; expect(putEntry(t, 'b', { id: 'b', x: 3 })).toBe('# top\n- id: a\n  x: 1\n\n# about b\n- id: b\n  x: 3\n'); expect(putEntry(t, 'c', { id: 'c' })).toBe(`${t}- id: c\n`) })
})
describe('comparison', () => {
  it('finds the changed lines', () => { expect(lineDiff(['a', 'b', 'c', 'd'], ['a', 'x', 'c', 'd', 'e'])).toEqual([{ kind: 'same', text: 'a' }, { kind: 'old', text: 'b' }, { kind: 'new', text: 'x' }, { kind: 'same', text: 'c' }, { kind: 'same', text: 'd' }, { kind: 'new', text: 'e' }]); expect(lineDiff([], ['a'])).toEqual([{ kind: 'new', text: 'a' }]); expect(changesOnly(lineDiff(['a', 'b', 'c'], ['a', 'b', 'x'])).map((l) => l.text)).toEqual(['b', 'c', 'x']) })
  it('names list entries by their id', () => { expect(flatten({ stem: 'S', choices: [{ id: 'a', text: 'T', correct: true }], clues: ['x'] })).toEqual(['stem: S', 'choices a, text: T', 'choices a, correct: true', 'clues 1: x']); expect(manifest.counts.topics).toBe(797) })
})
