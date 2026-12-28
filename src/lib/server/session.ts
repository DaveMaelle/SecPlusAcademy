import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { db, must } from './supabase'
import { ensureContent } from './sync'

export type Prefs = { theme: 'system' | 'light' | 'dark'; text_scale: number; daily_minutes: number }
/** The single entry point for private pages and actions: proves the session, then returns a client limited to that user's rows. */
export const requireUser = cache(async () => {
  const supabase = await db(); const { data } = await supabase.auth.getClaims(); const id = data?.claims?.sub
  if (!id) redirect('/login')
  const [content, prefs, profile] = await Promise.all([ensureContent(supabase), supabase.from('user_preferences').select('theme,text_scale,daily_minutes').maybeSingle(), supabase.from('profiles').select('display_name,time_zone').maybeSingle()])
  return { supabase, id: id as string, email: (data?.claims?.email as string) ?? '', prefs: (must(prefs) ?? { theme: 'system', text_scale: 100, daily_minutes: 60 }) as Prefs, name: ((profile.data?.display_name as string) ?? '').replace(/^./, (c) => c.toUpperCase()), timeZone: (profile.data?.time_zone as string) ?? 'UTC', content }
})
const owners = new Set<string>()
/** The first account owns this installation. Only the owner may change content or use features that cost money. */
export const isOwner = cache(async () => { const { supabase, id } = await requireUser(); if (owners.has(id)) return true; const r = await supabase.rpc('is_owner'); if (r.data === true) owners.add(id); return r.data === true })
/** While a timed exam runs, nothing that contains answers may be opened. */
export const timedExamRunning = cache(async () => {
  const { supabase } = await requireUser(); const open = must(await supabase.from('exam_attempts').select('expires_at').eq('status', 'in_progress')) as { expires_at: string | null }[]
  return open.some((e) => e.expires_at && Date.parse(e.expires_at) > Date.now())
})
