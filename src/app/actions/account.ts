'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireUser } from '@/lib/server/session'
import type { FormState } from './auth'

const Prefs = z.object({ theme: z.enum(['system', 'light', 'dark']), text_scale: z.coerce.number().int().min(85).max(150), daily_minutes: z.coerce.number().int().min(5).max(720), time_zone: z.string().refine((z) => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true } catch { return false } }) })
export async function savePrefs(_: FormState, f: FormData): Promise<FormState> {
  const { supabase, id } = await requireUser(); const p = Prefs.safeParse(Object.fromEntries(f)); if (!p.success) return { error: 'Check the values and try again.' }
  const { time_zone, ...prefs } = p.data
  const [a, b] = await Promise.all([supabase.from('user_preferences').update({ ...prefs, updated_at: new Date().toISOString() }).eq('user_id', id), supabase.from('profiles').update({ time_zone }).eq('user_id', id)])
  if (a.error || b.error) return { error: 'The settings could not be saved.' }; revalidatePath('/', 'layout'); return { ok: 'Settings saved.' }
}
export async function restoreData(_: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireUser(); const file = f.get('file'); if (!(file instanceof File) || !file.size) return { error: 'Choose a backup file first.' }
  let data: { format?: string; tables?: Record<string, unknown[]> }; try { data = JSON.parse(await file.text()) } catch { return { error: 'That file is not valid JSON.' } }
  if (data.format !== 'security-plus-academy-backup' || !data.tables) return { error: 'That file is not a Security+ Academy backup.' }
  const r = await supabase.rpc('restore_my_data', { p_data: data.tables }); if (r.error) return { error: `Nothing was restored: ${r.error.message}` }
  revalidatePath('/', 'layout'); const n = Object.values(r.data as Record<string, number>).reduce((a, b) => a + b, 0); return { ok: n ? `Restored ${n} missing record${n === 1 ? '' : 's'}. Existing records were left as they are.` : 'Everything in that backup is already here.' }
}
export async function resetProgress(_: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireUser(); const r = await supabase.rpc('reset_progress', { p_confirm: String(f.get('confirm') ?? '') })
  if (r.error) return { error: 'Type the phrase exactly as shown. Nothing was changed.' }; revalidatePath('/', 'layout'); return { ok: 'Progress reset. Your notes, bookmarks, highlights and own flashcards are still here.' }
}
export async function deleteAccount(_: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireUser(); const r = await supabase.rpc('delete_my_account', { p_confirm: String(f.get('confirm') ?? '') })
  if (r.error) return { error: 'Type the phrase exactly as shown. Nothing was changed.' }; await supabase.auth.signOut(); redirect('/login?gone=1')
}
