import { z } from 'zod'
import type { Diagram } from '@/lib/content/schema'
import type { CardState } from '@/lib/engine/schedule'

/** One result that was produced without internet. The id is made in the browser, so sending it twice saves it once. */
export const Entry = z.discriminatedUnion('type', [
  z.object({ type: z.literal('answer'), id: z.uuid(), at: z.number().int(), question: z.string().max(40), hash: z.string().max(80), selected: z.array(z.string().max(40)).min(1).max(6), confidence: z.number().int().min(1).max(3).nullable(), ms: z.number().int().min(0).max(3_600_000) }),
  z.object({ type: z.literal('review'), id: z.uuid(), at: z.number().int(), key: z.string().regex(/^[cu]:[\w.-]+$/), rating: z.number().int().min(1).max(4) }),
  z.object({ type: z.literal('section'), id: z.uuid(), at: z.number().int(), lesson: z.string().max(100), anchor: z.string().max(200) }),
])
export type Entry = z.infer<typeof Entry>
export const Batch = z.object({ owner: z.string().max(64), entries: z.array(Entry).min(1).max(200) })
/** saved: in the database. newer: another device has a later review of this card, which was kept. changed: the question was corrected since the download. invalid: cannot be used. */
export type Status = 'saved' | 'newer' | 'changed' | 'invalid'
export type SyncResult = { results: { id: string; status: Status }[] }

export type OffLesson = { id: string; title: string; objective: string; minutes: number; body: string; sections: { anchor: string; title: string }[]; read: string[] }
export type OffQuestion = { id: string; hash: string; objective: string; level: number; scenario?: string; stem: string; select: number; seen: boolean; explanation: string; choices: { id: string; text: string; correct: boolean; why: string }[] }
export type OffCard = { key: string; objective: string | null; front: string; back: string; due: string | null; reps: number; state: CardState | null }
export type Pack = { version: 1; domain: string; title: string; release: string; owner: string; at: string; lessons: OffLesson[]; diagrams: Record<string, Diagram>; questions: OffQuestion[]; cards: OffCard[] }
