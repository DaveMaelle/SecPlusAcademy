'use server'
import { z } from 'zod'
import { review } from '@/lib/engine/schedule'
import { requireUser } from '@/lib/server/session'

const Key = z.string().regex(/^[cu]:[\w.-]+$/)
export async function reviewCard(key: string, rating: number, expectedReps: number): Promise<{ ok: true; due: string } | { ok: false; reason: 'stale' | 'retry' }> {
  const { supabase } = await requireUser(); const k = Key.parse(key); const r = z.number().int().min(1).max(4).parse(rating) as 1 | 2 | 3 | 4
  const cur = await supabase.from('flashcard_schedules').select('state,reps').eq('card_key', k).maybeSingle(); if (cur.error) return { ok: false, reason: 'retry' }
  const next = review(cur.data?.state ?? null, r, new Date())
  const res = await supabase.rpc('record_flashcard_review', { p_card_key: k, p_rating: r, p_state: next.state, p_due: next.due.toISOString(), p_expected_reps: expectedReps })
  return res.error ? { ok: false, reason: res.error.code === '40001' ? 'stale' : 'retry' } : { ok: true, due: next.due.toISOString() }
}
export async function suspendCard(key: string, suspended: boolean) {
  const { supabase } = await requireUser(); const k = Key.parse(key); const cur = await supabase.from('flashcard_schedules').select('card_key').eq('card_key', k).maybeSingle()
  const r = cur.data ? await supabase.from('flashcard_schedules').update({ suspended }).eq('card_key', k) : await supabase.from('flashcard_schedules').insert({ card_key: k, due_at: new Date().toISOString(), state: review(null, 3, new Date()).state, suspended })
  if (r.error) throw new Error('The change could not be saved.')
}
