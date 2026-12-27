import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { decideReview, MAX_AGE_DAYS, pickCards, pickQuestions, sane, splitSections } from '@/lib/engine/offline'
import { review } from '@/lib/engine/schedule'
import { Batch } from '@/lib/offline/types'
import lessons from '@/generated/lessons.json'

const now = Date.parse('2027-01-10T12:00:00Z'); const h = 3_600_000
describe('results that were produced offline', () => {
  it('never replace a newer review from another device', () => {
    const other = review(null, 3, new Date(now)); const d = decideReview({ state: other.state, reps: 1 }, 1, now - h)
    expect(d.kind).toBe('newer')
  })
  it('count once, even when they are sent twice', () => {
    const first = decideReview({ state: null, reps: 0 }, 3, now); if (first.kind !== 'apply') throw new Error(first.kind)
    expect(decideReview({ state: first.state, reps: 1 }, 3, now).kind).toBe('duplicate')
  })
  it('schedule a card from the moment it was reviewed, not from the moment it was sent', () => {
    const d = decideReview({ state: null, reps: 0 }, 4, now - 48 * h); if (d.kind !== 'apply') throw new Error(d.kind)
    expect(d.due.toISOString()).toBe(review(null, 4, new Date(now - 48 * h)).due.toISOString()); expect(Date.parse(d.state.last_review as string)).toBe(now - 48 * h)
  })
  it('continue from the state in the database when that state is older', () => {
    const saved = review(null, 3, new Date(now - 100 * h)); const d = decideReview({ state: saved.state, reps: 1 }, 3, now); if (d.kind !== 'apply') throw new Error(d.kind)
    expect(d.state.reps).toBe(2)
  })
  it('survive a wrong device clock', () => { expect(sane(now + 5 * h, now)).toBe(now); expect(sane(now - h, now)).toBe(now - h); expect(sane(now - (MAX_AGE_DAYS + 1) * 24 * h, now)).toBeNull() })
  it('are checked before anything else happens', () => {
    const e = { type: 'review', id: crypto.randomUUID(), at: now, key: 'c:x', rating: 3 }; expect(Batch.safeParse({ owner: 'a', entries: [e] }).success).toBe(true)
    for (const bad of [{ ...e, rating: 5 }, { ...e, key: 'x' }, { ...e, id: '1' }, { ...e, type: 'exam' }]) expect(Batch.safeParse({ owner: 'a', entries: [bad] }).success).toBe(false)
    expect(Batch.safeParse({ owner: 'a', entries: Array(201).fill(e) }).success).toBe(false)
  })
})
describe('choosing what to study offline', () => {
  it('puts the longest overdue card first and adds a few new ones', () => {
    const c = (id: number, due: number | null) => ({ id, due: due === null ? null : new Date(now + due * h).toISOString() }); const cards = [c(1, 5), c(2, -1), c(3, null), c(4, -9), ...Array.from({ length: 20 }, (_, i) => c(10 + i, null))]
    const r = pickCards(cards, now, 3).map((x) => x.id); expect(r).toEqual([4, 2, 3, 10, 11])
  })
  it('asks questions that were never answered first', () => { const qs = Array.from({ length: 30 }, (_, i) => ({ i, seen: i % 2 === 0 })); expect(pickQuestions(qs, 15).every((q) => !q.seen)).toBe(true); expect(pickQuestions(qs, 40)).toHaveLength(30) })
})
it('every lesson splits into exactly its sections, with no box cut in half', () => {
  for (const l of lessons as { id: string; body: string; sections: { title: string }[] }[]) {
    const parts = splitSections(l.body); expect(parts.length, l.id).toBe(l.sections.length); expect(parts.join('\n').replace(/\s+/g, ' ').trim(), l.id).toBe(l.body.replace(/\s+/g, ' ').trim())
    for (const p of parts) { const marks = p.split('\n').filter((x) => /^:{3,}/.test(x)); expect(marks.length % 2, l.id).toBe(0) }
  }
})
it('the worker stores one page and static files only', () => {
  const sw = readFileSync('public/sw.js', 'utf8'); expect(sw.match(/cache\.put\(/g)).toHaveLength(2); expect(sw).not.toMatch(/cache\.add|cookie['"]|\/api\//i); expect(sw).toContain("credentials: 'omit'")
})
