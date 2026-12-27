'use server'
import { revalidatePath } from 'next/cache'
import { addDays } from '@/lib/engine/plan'
import { PlanSchema } from '@/lib/server/plan'
import { localDay } from '@/lib/server/progress'
import { requireUser } from '@/lib/server/session'
import type { FormState } from './auth'

/** "2027-01-04, 2027-01-10 to 2027-01-14", one entry per line or separated by commas. */
function parseOff(text: string): string[] | null {
  const out: string[] = []
  for (const part of text.split(/[\n,;]+/).map((t) => t.trim()).filter(Boolean)) {
    const m = part.match(/^(\d{4}-\d{2}-\d{2})(?:\s*(?:to|-|–)\s*(\d{4}-\d{2}-\d{2}))?$/); if (!m) return null; const end = m[2] ?? m[1]; if (end < m[1] || Number.isNaN(Date.parse(m[1])) || Number.isNaN(Date.parse(end))) return null
    for (let d = m[1]; d <= end; d = addDays(d, 1)) { out.push(d); if (out.length > 400) return null }
  }
  return [...new Set(out)].sort()
}
export async function savePlan(_: FormState, f: FormData): Promise<FormState> {
  const { supabase, id, timeZone } = await requireUser(); const today = localDay(Date.now(), timeZone); const off = parseOff(String(f.get('off') ?? ''))
  if (!off) return { error: 'Write free days as 2027-01-04, or as a range: 2027-01-10 to 2027-01-14.' }
  if (!f.getAll('days').length) return { error: 'Choose at least one weekday.' }
  const p = PlanSchema.safeParse({ examDate: f.get('examDate'), days: f.getAll('days').map(Number), minutes: Number(f.get('minutes')), start: f.get('start'), pace: f.get('pace'), focus: f.getAll('focus'), off })
  if (!p.success) return { error: 'Check the exam date, the minutes (20 to 480) and the start time.' }
  if (p.data.examDate <= today) return { error: 'The exam date must be in the future.' }
  if (p.data.examDate > addDays(today, 730)) return { error: 'The exam date can be at most two years away.' }
  const row = { exam_date: p.data.examDate, settings: p.data, updated_at: new Date().toISOString() }
  const old = await supabase.from('study_plans').select('id').order('updated_at', { ascending: false }).limit(1).maybeSingle(); if (old.error) return { error: 'The plan could not be saved.' }
  const r = old.data ? await supabase.from('study_plans').update(row).eq('id', old.data.id) : await supabase.from('study_plans').insert({ ...row, user_id: id })
  if (r.error) return { error: 'The plan could not be saved.' }; revalidatePath('/', 'layout'); return { ok: 'Plan saved.' }
}
export async function deletePlan(): Promise<void> { const { supabase, id } = await requireUser(); await supabase.from('study_plans').delete().eq('user_id', id); revalidatePath('/', 'layout') }
