// Rules for results that were produced without internet. The database stays authoritative, and newer progress is never overwritten.
import { review, type CardState } from './schedule'

const DAY = 86_400_000
export const MAX_AGE_DAYS = 90
/** A device clock can be wrong. Times in the future become now, and very old ones are refused. */
export function sane(at: number, now: number): number | null { return at < now - MAX_AGE_DAYS * DAY ? null : Math.min(at, now) }
export type Saved = { state: CardState | null; reps: number }
/** What to do with one offline review, given what the database knows about the card. */
export function decideReview(saved: Saved, rating: 1 | 2 | 3 | 4, at: number): { kind: 'duplicate' | 'newer' } | { kind: 'apply'; state: CardState; due: Date } {
  const last = saved.state?.last_review ? Date.parse(saved.state.last_review as string) : null
  if (last !== null && last === at) return { kind: 'duplicate' }
  if (last !== null && last > at) return { kind: 'newer' }
  const next = review(saved.state, rating, new Date(at)); return { kind: 'apply', state: next.state, due: next.due }
}
/** Due cards first, the longest overdue one at the top. Then a few new ones. */
export function pickCards<T extends { due: string | null }>(cards: T[], now: number, fresh = 10): T[] {
  return [...cards.filter((c) => c.due && Date.parse(c.due) <= now).sort((a, b) => Date.parse(a.due!) - Date.parse(b.due!)), ...cards.filter((c) => !c.due).slice(0, fresh)]
}
/** Cuts a lesson at its main headings. A heading inside a code block does not count. */
export function splitSections(body: string): string[] {
  const out: string[] = []; let fence = false
  for (const line of body.split('\n')) { if (/^(```|~~~)/.test(line)) fence = !fence; if (!fence && line.startsWith('## ')) out.push(line); else if (out.length) out[out.length - 1] += `\n${line}`; else if (line.trim()) out.push(line) }
  return out
}
/** Questions that were never answered come first, in random order. */
export function pickQuestions<T extends { seen: boolean }>(qs: T[], count: number, rng: () => number = Math.random): T[] {
  return qs.map((q) => ({ q, k: rng() + (q.seen ? 1 : 0) })).sort((a, b) => a.k - b.k).slice(0, count).map((x) => x.q)
}
