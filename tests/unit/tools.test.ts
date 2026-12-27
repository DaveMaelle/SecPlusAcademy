import { describe, expect, it } from 'vitest'
import { masked } from '@/components/acronyms'
import { compare, matches } from '@/components/console'
import { longestRow, milestones, type Facts } from '@/lib/engine/milestones'
import { acronymEntries, manifest } from '@/lib/server/content'

describe('milestones', () => {
  const none: Facts = { lessons: [], lessonsPerDomain: { '1.0': 2 }, answers: [], cards: [], practicals: [], exams: [], days: [] }
  it('claims nothing for a new account', () => { const m = milestones(none); expect(m.every((x) => x.at === null && x.have === 0)).toBe(true); expect(new Set(m.map((x) => x.code)).size).toBe(m.length) })
  it('counts different questions, not repetitions, and dates a milestone to the moment it was reached', () => { const answers = Array.from({ length: 150 }, (_, i) => ({ question: `q${i % 100}`, at: 1000 + i })); const m = milestones({ ...none, answers }).find((x) => x.code === 'questions-100')!; expect(m.at).toBe(1099); expect(milestones({ ...none, answers: answers.slice(0, 99).concat(answers.slice(0, 50)) }).find((x) => x.code === 'questions-100')).toMatchObject({ have: 99, at: null }) })
  it('needs 80% in a lab, and all lessons of a domain', () => { const p = (share: number) => ({ id: 'l', kind: 'lab' as const, share, at: 5 }); expect(milestones({ ...none, practicals: [p(0.79)] }).find((x) => x.code === 'lab-1')!.at).toBeNull(); expect(milestones({ ...none, practicals: [p(0.8)] }).find((x) => x.code === 'lab-1')!.at).toBe(5); expect(milestones({ ...none, lessons: [{ id: 'a', domain: '1.0', at: 1 }] }).find((x) => x.code === 'domain-1')).toMatchObject({ have: 1, need: 2, at: null }) })
  it('finds rows of days across months and ignores duplicates', () => { expect(longestRow(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-01', '2026-03-05'], 3)).toEqual({ best: 3, at: Date.parse('2026-03-01T12:00:00Z') }); expect(longestRow([], 7)).toEqual({ best: 0, at: null }) })
})
describe('evidence console', () => {
  it('sorts numbers as numbers, and addresses by their parts', () => { expect(['10', '9', '100'].sort(compare)).toEqual(['9', '10', '100']); expect(['$1,200', '$900'].sort(compare)).toEqual(['$900', '$1,200']); expect(['10.0.0.12', '10.0.0.2'].sort(compare)).toEqual(['10.0.0.2', '10.0.0.12']) })
  it('filters by several words and leaves out words with a minus', () => { const l = 'Failed password for admin from 203.0.113.9'; expect(matches(l, 'failed admin')).toBe(true); expect(matches(l, 'failed -admin')).toBe(false); expect(matches(l, '')).toBe(true); expect(matches(l, 'root')).toBe(false) })
})
it('never shows the answer in the situation of an acronym quiz', () => { const by = new Map(manifest.acronyms.map((a) => [a.id, a])); for (const e of acronymEntries) { const a = by.get(e.id)!; const t = masked({ id: e.id, acronym: a.acronym, expansion: a.officialExpansion, page: 0, entry: e }); expect(new RegExp(`(?<![\\w-])${a.acronym.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![\\w-])`).test(t), e.id).toBe(false) } })
