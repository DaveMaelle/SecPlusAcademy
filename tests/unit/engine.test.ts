import { describe, expect, it } from 'vitest'
import type { Task } from '@/lib/content/schema'
import { gradePractical, gradeQuestion, gradeTask } from '@/lib/engine/grade'
import { topicMastery, type Evidence } from '@/lib/engine/mastery'
import { interval, preview, review } from '@/lib/engine/schedule'
import { near, search } from '@/lib/engine/search'
import { apportion, blueprintGaps, pickBlueprint, pickFresh, pickWeak, shuffle, spread, type Candidate, type History } from '@/lib/engine/select'

const DAY = 86_400_000; const NOW = Date.parse('2026-12-26T12:00:00Z'); const base = { title: 't', instructions: 'i', guided: 'g', hint: 'h' }
const c = (id: string, correct = false) => ({ id, text: id, correct, why: '' }); const seq = (n = 7) => () => { n = (n * 16807) % 2147483647; return n / 2147483647 }

describe('question grading', () => {
  it('needs exactly the right set', () => {
    const one = { choices: [c('x', true), c('y'), c('z')] }; const two = { choices: [c('x', true), c('y', true), c('z')] }
    expect(gradeQuestion(one, ['x'])).toBe(true); expect(gradeQuestion(one, ['y'])).toBe(false); expect(gradeQuestion(one, [])).toBe(false); expect(gradeQuestion(two, ['y', 'x'])).toBe(true); expect(gradeQuestion(two, ['x'])).toBe(false); expect(gradeQuestion(two, ['x', 'y', 'z'])).toBe(false); expect(gradeQuestion(one, ['x', 'x'])).toBe(true)
  })
})
describe('PBQ grading and partial credit', () => {
  const match: Task = { kind: 'match', id: 'm', points: 6, ...base, options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], items: [{ id: '1', text: '', accept: ['a'], why: '' }, { id: '2', text: '', accept: ['a', 'b'], why: '' }, { id: '3', text: '', accept: ['b'], why: '' }] }
  it('gives credit for each match and accepts every valid alternative', () => { expect(gradeTask(match, { 1: 'a', 2: 'b', 3: 'a' }).earned).toBe(4); expect(gradeTask(match, { 1: 'a', 2: 'a', 3: 'b' }).earned).toBe(6) })
  it('gives nothing for a missing response', () => { expect(gradeTask(match, undefined).earned).toBe(0) })
  const table: Task = { kind: 'table', id: 't', points: 4, ...base, rowHeader: '', columns: [{ id: 'x', label: '', options: [{ id: 'p', label: '' }, { id: 'q', label: '' }] }, { id: 'y', label: '', options: [{ id: 'p', label: '' }, { id: 'q', label: '' }] }], rows: [{ id: 'r1', label: '', accept: { x: ['p'], y: ['q'] }, why: '' }, { id: 'r2', label: '', accept: { x: ['q'], y: ['q'] }, why: '' }] }
  it('grades every table cell on its own', () => { expect(gradeTask(table, { r1: { x: 'p', y: 'p' }, r2: { x: 'q', y: 'q' } }).earned).toBe(3) })
  const order: Task = { kind: 'order', id: 'o', points: 3, ...base, items: ['a', 'b', 'c'].map((id) => ({ id, text: id, why: '' })) }
  it('grades order by position, and an untouched list earns nothing', () => { expect(gradeTask(order, ['a', 'b', 'c']).earned).toBe(3); expect(gradeTask(order, ['b', 'a', 'c']).earned).toBe(1); expect(gradeTask(order, undefined).earned).toBe(0) })
  const select: Task = { kind: 'select', id: 's', points: 4, ...base, choose: 2, options: [c('a', true), c('b', true), c('x'), c('y')] }
  it('cancels a right pick for each wrong one, and never goes below zero', () => { expect(gradeTask(select, ['a', 'b']).earned).toBe(4); expect(gradeTask(select, ['a']).earned).toBe(2); expect(gradeTask(select, ['a', 'x']).earned).toBe(0); expect(gradeTask(select, ['x', 'y']).earned).toBe(0); expect(gradeTask(select, ['a', 'b', 'x', 'y']).earned).toBe(0) })
  it('adds the tasks up and ignores hostile input', () => { expect(gradePractical([match, order], { m: { 1: 'a' }, o: ['a', 'b', 'c'] })).toMatchObject({ earned: 5, possible: 9 }); expect(gradeTask(table, { r1: 'p' }).earned).toBe(0); expect(gradeTask(match, ['a', 'a', 'b']).earned).toBe(0) })
})
describe('mastery', () => {
  const ev = (key: string, credit: number, o: Partial<Evidence> = {}): Evidence => ({ key, topics: [], difficulty: 3, credit, confidence: 3, at: NOW - 60_000, ...o })
  it('does not treat reading as mastery', () => { expect(topicMastery([], true, NOW)).toMatchObject({ state: 'introduced', score: 0 }); expect(topicMastery([], false, NOW).state).toBe('not started') })
  it('cannot be reached by repeating one question', () => { const r = topicMastery(Array.from({ length: 50 }, (_, i) => ev('q1', 1, { at: NOW - i * 1000 })), true, NOW); expect(r.state).not.toBe('mastered'); expect(r.score).toBeLessThan(0.65); expect(r.distinct).toBe(1) })
  it('is reached by different, hard questions', () => { expect(topicMastery(['a', 'b', 'c', 'd', 'e', 'f'].map((k) => ev(k, 1)), true, NOW).state).toBe('mastered') })
  it('needs at least one item at level 3 or 4', () => { expect(topicMastery(Array.from({ length: 30 }, (_, i) => ev(`q${i}`, 1, { difficulty: 1 })), true, NOW).state).toBe('proficient') })
  it('counts hard items more, and guesses less', () => { expect(topicMastery([ev('a', 1, { difficulty: 4 })], true, NOW).score).toBeGreaterThan(topicMastery([ev('a', 1, { difficulty: 1 })], true, NOW).score); expect(topicMastery([ev('a', 1, { confidence: 1 })], true, NOW).score).toBeCloseTo(topicMastery([ev('a', 1)], true, NOW).score / 2) })
  it('asks for revision after a long gap or two misses in a row', () => { const ok = ['a', 'b', 'c', 'd', 'e']; expect(topicMastery(ok.map((k) => ev(k, 1, { at: NOW - 40 * DAY })), true, NOW).state).toBe('revision required'); expect(topicMastery([...ok.map((k) => ev(k, 1, { at: NOW - DAY })), ev('f', 0), ev('g', 0, { at: NOW - 1000 })], true, NOW).state).toBe('revision required') })
  it('always stays between 0 and 1', () => { const r = seq(); for (let i = 0; i < 300; i++) { const s = topicMastery(Array.from({ length: 1 + Math.floor(r() * 12) }, (_, k) => ev(`q${Math.floor(r() * 6)}`, r() > 0.5 ? 1 : r(), { difficulty: 1 + Math.floor(r() * 4), at: NOW - r() * 200 * DAY - k })), true, NOW).score; expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(1) } })
})
describe('exam assembly', () => {
  const pool: Candidate[] = ['1.0', '2.0', '3.0', '4.0', '5.0'].flatMap((d) => Array.from({ length: 40 }, (_, i) => ({ id: `${d}-${i}`, domain: d, objective: d, topics: [d], difficulty: 1 + (i % 4) }))); const w = { '1.0': 12, '2.0': 22, '3.0': 18, '4.0': 28, '5.0': 20 }; const h = (o: Partial<History> = {}): History => ({ lastAt: NOW - DAY, lastCorrect: true, wrong: 0, seen: 1, lowConfidence: false, slow: false, ...o })
  it('splits any exam length exactly', () => { for (let n = 1; n <= 200; n++) expect(Object.values(apportion(n, w)).reduce((a, b) => a + b)).toBe(n); expect(apportion(90, w)).toEqual({ '1.0': 11, '2.0': 20, '3.0': 16, '4.0': 25, '5.0': 18 }) })
  it('follows the official weights without repeating a question', () => { const e = pickBlueprint(pool, 90, w, new Map(), seq())!; expect(e).toHaveLength(90); expect(new Set(e.map((q) => q.id)).size).toBe(90); expect(e.filter((q) => q.domain === '4.0')).toHaveLength(25) })
  it('represents every objective of a domain when the quota allows it', () => {
    const uneven: Candidate[] = ['1.0', '2.0', '3.0', '4.0', '5.0'].flatMap((d) => [1, 2, 3, 4].flatMap((o) => Array.from({ length: o === 1 ? 200 : 2 }, (_, i) => ({ id: `${d}-${o}-${i}`, domain: d, objective: `${d[0]}.${o}`, topics: [], difficulty: 3 }))))
    for (let t = 0; t < 20; t++) { const e = pickBlueprint(uneven, 90, w, new Map(), Math.random)!; expect(new Set(e.map((q) => q.objective)).size).toBe(20); expect(e).toHaveLength(90) }
  })
  it('stays locked while a single objective has no questions, even if its domain has plenty', () => {
    const o = (id: string, questions: number) => ({ id, domain: `${id[0]}.0`, questions }); const full = ['1.1', '2.1', '3.1', '4.1', '5.1'].map((x) => o(x, 60))
    expect(blueprintGaps(full, 90, w).ready).toBe(true)
    const one = blueprintGaps([...full, o('5.2', 0)], 90, w); expect(one.ready).toBe(false); expect(one.empty).toEqual(['5.2']); expect(one.short).toEqual([])
    const thin = blueprintGaps([...full.slice(0, 4), o('5.1', 5)], 90, w); expect(thin.ready).toBe(false); expect(thin.short).toEqual(['5.0'])
  })
  it('spreads PBQs over the domains before repeating one', () => {
    const p = ['1.1', '1.2', '1.3', '4.1', '4.2', '4.3', '5.1'].map((objective, i) => ({ id: i, objective }))
    for (let t = 0; t < 20; t++) { expect(new Set(spread(p, 3, Math.random).map((x) => x.objective[0])).size).toBe(3); expect(spread(p, 5, Math.random)).toHaveLength(5) }
  })
  it('refuses to fake a blueprint when a domain is short of questions', () => { expect(pickBlueprint(pool.filter((q) => q.domain === '1.0'), 90, w, new Map(), seq())).toBeNull() })
  it('puts unseen questions first, then the oldest', () => { const hist = new Map(pool.slice(0, 199).map((q, i) => [q.id, h({ lastAt: NOW - i * DAY })])); const p = pickFresh(pool, 3, hist, seq()).map((q) => q.id); expect(p).toEqual([pool[199].id, pool[198].id, pool[197].id]) })
  it('puts recent mistakes ahead of questions you know', () => { const ps = pool.slice(0, 10); const hist = new Map(ps.map((q, i) => [q.id, h(i === 6 ? { lastCorrect: false, wrong: 2 } : {})])); expect(pickWeak(ps, 1, hist, new Map([['1.0', 0.9]]), NOW, seq())[0].id).toBe(ps[6].id) })
  it('shuffles fairly', () => { const n = [0, 0, 0, 0]; const r = seq(); for (let i = 0; i < 8000; i++) n[shuffle(['k', 'a', 'b', 'c'], r).indexOf('k')]++; n.forEach((x) => expect(Math.abs(x - 2000)).toBeLessThan(200)) })
})
describe('spaced repetition', () => {
  const t0 = new Date('2026-12-26T12:00:00Z')
  it('spaces the ratings in order, and brings failures back soon', () => { const [again, hard, good, easy] = preview(null, t0).map((d) => Date.parse(d) - +t0); expect(again).toBeLessThanOrEqual(hard); expect(hard).toBeLessThanOrEqual(good); expect(good).toBeLessThan(easy); expect(again).toBeLessThan(10 * 60_000) })
  it('lengthens the gap with each success, and shortens it after a lapse', () => { let s = review(null, 3, t0); const gaps: number[] = []; let now = s.due; for (let i = 0; i < 6; i++) { const n = review(s.state, 3, now); gaps.push(+n.due - +now); s = n; now = n.due } expect(gaps.at(-1)!).toBeGreaterThan(gaps[1]); const lapse = review(s.state, 1, now); expect(+lapse.due - +now).toBeLessThan(DAY); expect(lapse.state.lapses).toBe(1) })
  it('survives being stored as JSON', () => { const a = review(null, 3, t0); expect(review(JSON.parse(JSON.stringify(a.state)), 3, a.due).due).toEqual(review(a.state, 3, a.due).due) })
  it('stays within two days of the 180 day limit (FSRS keeps Easy just after Good)', () => { let s = review(null, 4, t0); for (let i = 0; i < 25; i++) { const now = s.due; s = review(s.state, 4, now); expect((+s.due - +now) / DAY).toBeLessThanOrEqual(182) } })
  it('describes intervals', () => { expect(interval(new Date(NOW + 10 * 60_000).toISOString(), NOW)).toBe('10 min'); expect(interval(new Date(NOW + 3 * DAY).toISOString(), NOW)).toBe('3 d') })
})
describe('search', () => {
  const docs = [{ kind: 'L', title: 'Access control vestibule', text: 'A small space between two doors.', href: '1' }, { kind: 'L', title: 'Honeypot', text: 'A decoy system.', href: '2' }, { kind: 'A', title: 'SAML', text: 'Security Assertions Markup Language. Federation between an identity provider and a service.', href: '3' }]
  it('finds titles, partial words, typos and synonyms', () => { expect(search(docs, 'vestibule')[0].href).toBe('1'); expect(search(docs, 'honey')[0].href).toBe('2'); expect(search(docs, 'honeypto')[0].href).toBe('2'); expect(search(docs, 'mantrap')[0].href).toBe('1'); expect(search(docs, 'federation')[0].href).toBe('3') })
  it('returns nothing for nonsense', () => { expect(search(docs, 'zzqx')).toEqual([]); expect(search(docs, 'the')).toEqual([]) })
  it('counts a swapped pair as one typo and keeps short words strict', () => { expect(near('honeypto', 'honeypot')).toBe(true); expect(near('ids', 'ips')).toBe(false) })
})
