'use server'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { z } from 'zod'
import { requireUser } from '@/lib/server/session'
import { db } from '@/lib/server/supabase'

export type FormState = { error?: string; ok?: string } | null
const Email = z.email(); const Password = z.string().min(12, 'Use at least 12 characters').max(200)
const safeNext = (n: unknown) => (typeof n === 'string' && /^\/(?![/\\])/.test(n) ? n : '/')
const origin = async () => { const h = await headers(); return `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('x-forwarded-host') ?? h.get('host')}` }

export async function signIn(_: FormState, f: FormData): Promise<FormState> {
  const email = Email.safeParse(f.get('email')); const password = String(f.get('password') ?? '')
  if (!email.success || !password) return { error: 'Enter your email address and password.' }
  const { error } = await (await db()).auth.signInWithPassword({ email: email.data, password })
  if (error) return { error: error.code === 'email_not_confirmed' ? 'Confirm your email address first. Use the link in the message from Supabase, then sign in here.' : error.status && error.status < 500 ? 'That email and password do not match.' : 'The sign-in service cannot be reached. Try again in a minute.' }
  redirect(safeNext(f.get('next')))
}
/** First run only. The database itself refuses any later registration, so this check is a courtesy and not the control. */
export async function createOwner(_: FormState, f: FormData): Promise<FormState> {
  const email = Email.safeParse(f.get('email')); const password = Password.safeParse(f.get('password'))
  if (!email.success) return { error: 'Enter a valid email address.' }
  if (!password.success) return { error: password.error.issues[0].message }
  if (f.get('password') !== f.get('confirm')) return { error: 'The two passwords are different.' }
  const supabase = await db(); const open = await supabase.rpc('setup_open')
  if (open.error) return { error: 'The database cannot be reached, or its migrations have not been applied yet.' }
  if (!open.data) return { error: 'This academy already has an owner. Sign in instead.' }
  const { data, error } = await supabase.auth.signUp({ email: email.data, password: password.data, options: { emailRedirectTo: `${await origin()}/auth/callback` } })
  if (error) return { error: error.message }
  if (!data.session) return { ok: 'Account created. Open the confirmation email from Supabase, then come back and sign in.' }
  redirect('/')
}
export async function signOut() { await (await db()).auth.signOut(); redirect('/login') }
export async function requestReset(_: FormState, f: FormData): Promise<FormState> {
  const email = Email.safeParse(f.get('email')); if (!email.success) return { error: 'Enter a valid email address.' }
  await (await db()).auth.resetPasswordForEmail(email.data, { redirectTo: `${await origin()}/auth/callback?next=/settings` })
  return { ok: 'If that address has an account, a reset link is on its way.' } // the same answer either way, so nobody can test addresses
}
export async function changePassword(_: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireUser(); const p = Password.safeParse(f.get('password')); if (!p.success) return { error: p.error.issues[0].message }
  if (f.get('password') !== f.get('confirm')) return { error: 'The two passwords are different.' }
  const { error } = await supabase.auth.updateUser({ password: p.data }); return error ? { error: error.message } : { ok: 'Password changed.' }
}
