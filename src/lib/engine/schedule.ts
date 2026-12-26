// Spaced repetition with FSRS-6 (ts-fsrs), using its published default parameters and a 90% retention target.
import { createEmptyCard, fsrs, generatorParameters, type Card, type Grade } from 'ts-fsrs'

const scheduler = fsrs(generatorParameters({ request_retention: 0.9, maximum_interval: 180, enable_fuzz: false }))
export type CardState = Record<string, unknown>
const revive = (s: CardState | null, now: Date): Card => (s ? ({ ...s, due: new Date(s.due as string), last_review: s.last_review ? new Date(s.last_review as string) : undefined } as unknown as Card) : createEmptyCard(now))
export function review(state: CardState | null, rating: 1 | 2 | 3 | 4, now: Date) { const { card } = scheduler.next(revive(state, now), now, rating as Grade); return { state: JSON.parse(JSON.stringify(card)) as CardState, due: card.due } }
export const preview = (state: CardState | null, now: Date) => ([1, 2, 3, 4] as const).map((r) => review(state, r, now).due.toISOString())
export function interval(due: string, now: number) { const m = Math.max(1, Math.round((Date.parse(due) - now) / 60_000)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : m < 43_200 ? `${Math.round(m / 1440)} d` : `${Math.round(m / 43_200)} mo` }
