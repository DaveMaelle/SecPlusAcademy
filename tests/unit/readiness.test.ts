import { describe, expect, it } from 'vitest'
import { R, readiness, type Answer, type ReadinessInput } from '@/lib/engine/readiness'

const DAY = 86_400_000; const now = Date.parse('2027-05-01T12:00:00Z'); const domains = ['1.0', '2.0', '3.0', '4.0', '5.0']
const objectives = (finished: number) => Array.from({ length: 28 }, (_, i) => ({ id: `o${i}`, lessons: 3, finished: i < finished ? 3 : i === finished ? 1 : 0 }))
const base = (o: Partial<ReadinessInput> = {}): ReadinessInput => ({ objectives: objectives(-1), topics: { total: 797, seen: 0 }, answers: [], exams: [], practicals: [], explained: 0, domains, misconceptions: { m1: 'Mixing up A and B' }, now, ...o })
const answers = (n: number, share: number, o: Partial<Answer> = {}, prefix = 'q'): Answer[] => Array.from({ length: n }, (_, i) => ({ question: `${prefix}${i}`, domain: domains[i % 5], difficulty: 3, correct: i % 100 < share * 100, confidence: 3, at: now - 10 * DAY + i, exam: null, misconception: `x${i}`, ...o }))
const exam = (id: string, share: number, days = 5) => ({ id, title: 'Certification simulation', questions: 90, minutes: 90, share, at: now - days * DAY })
const get = (r: ReturnType<typeof readiness>, id: string) => r.indicators.find((i) => i.id === id)!
const strong = (o: Partial<ReadinessInput> = {}) => base({
  objectives: objectives(28), topics: { total: 797, seen: 797 }, explained: 20,
  answers: [...answers(400, 0.95), ...['a', 'b', 'c'].flatMap((e, k) => answers(86, 0.9, { exam: e, at: now - (5 - k) * DAY }, e)), ...answers(60, 1, { at: now - DAY })],
  exams: [exam('a', 0.88), exam('b', 0.9), exam('c', 0.86)], practicals: [...Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, kind: 'pbq', share: 0.9, hints: 0, at: now })), ...Array.from({ length: 12 }, (_, i) => ({ id: `l${i}`, kind: 'lab', share: 0.9, hints: 0, at: now }))], ...o })

describe('readiness', () => {
  it('starts at the beginning and shows no data as no data', () => { const r = readiness(base()); expect(r.category).toBe('Early preparation'); expect(r.indicators.every((i) => i.status === 'no data')).toBe(true); expect(r.next!.conditions.every((c) => !c.done)).toBe(true) })
  it('reaches the highest category only with every main target', () => {
    const r = readiness(strong()); expect(r.indicators.filter((i) => i.status !== 'met').map((i) => i.id)).toEqual([]); expect(r.category).toBe('Practice targets achieved'); expect(r.next).toBeNull()
    for (const [o, id] of [[{ exams: [exam('a', 0.88), exam('b', 0.9)] }, 'exams'], [{ practicals: [] }, 'pbqs'], [{ objectives: objectives(27) }, 'objectives']] as const) { const x = readiness(strong(o as Partial<ReadinessInput>)); expect(get(x, id).status, id).not.toBe('met'); expect(x.category).toBe('Approaching readiness') }
  })
  it('does not count exams with repeated questions, without a clock, short ones or old ones', () => {
    const again = strong(); again.answers = [...again.answers, ...answers(86, 1, { exam: 'd', at: now }, 'a')]; again.exams = [exam('d', 0.99)]; expect(readiness(again).freshExams).toEqual([])
    for (const e of [{ ...exam('a', 0.95), minutes: null }, { ...exam('a', 0.95), questions: 20 }, { ...exam('a', 0.95), minutes: 200 }, exam('a', 0.95, 90)]) expect(readiness(strong({ exams: [e] })).freshExams).toEqual([])
  })
  it('counts only first answers, so repetition does not raise the domain result', () => { const wrong = answers(250, 0); const r = readiness(base({ answers: [...wrong, ...answers(250, 1, { at: now - DAY })] })); expect(get(r, 'domains').value).toBe('D1 0%, D2 0%, D3 0%, D4 0%, D5 0%'); expect(get(r, 'domains').status).toBe('not yet') })
  it('needs enough answers in every domain', () => { const few = answers(400, 1).filter((a) => a.domain !== '5.0'); const r = readiness(base({ answers: few })); expect(get(r, 'domains').status).toBe('not yet'); expect(get(r, 'domains').next).toBe('Answer more questions in Domain 5.'); expect(get(r, 'domains').value).toContain('D5 none') })
  it('never rounds a missed target up', () => { const r = readiness(strong({ exams: [exam('a', 0.8499), exam('b', 0.8499), exam('c', 0.8499)] })); expect(get(r, 'exams').status).toBe('not yet'); expect(get(r, 'exams').value).toContain('best 84%') })
  it('ignores PBQs that were solved with hints', () => { const r = readiness(base({ practicals: Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, kind: 'pbq', share: 1, hints: 1, at: now })) })); expect(get(r, 'pbqs').status).toBe('no data') })
  it('names repeated misconceptions', () => { const r = readiness(base({ answers: [...answers(120, 1), ...answers(3, 0, { misconception: 'm1' }, 'z')] })); expect(get(r, 'misconceptions')).toMatchObject({ status: 'not yet', value: '1: Mixing up A and B (3 times)' }) })
  it('measures memory only after some days', () => { const a = answers(40, 1, { at: now - 10 * DAY }); expect(get(readiness(base({ answers: [...a, ...answers(40, 1, { at: now - 9 * DAY })] })), 'kept').status).toBe('no data'); expect(get(readiness(base({ answers: [...a, ...answers(40, 1, { at: now - 10 * DAY + R.keptDays * DAY })] })), 'kept').status).toBe('met') })
  it('explains the way to the next category', () => { const r = readiness(base({ objectives: objectives(12), answers: answers(150, 1) })); expect(r.category).toBe('Early preparation'); expect(r.next).toEqual({ category: 'Developing', conditions: [{ text: '10 objectives studied', done: true }, { text: '200 different questions answered', done: false }] }); expect(readiness(base({ objectives: objectives(12), answers: answers(200, 0.5) })).category).toBe('Developing') })
})
