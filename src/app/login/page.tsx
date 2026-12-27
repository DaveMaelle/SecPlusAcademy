import Link from 'next/link'
import { redirect } from 'next/navigation'
import { signIn } from '../actions/auth'
import { Door } from '@/components/door'
import { ActionForm, Field } from '@/components/forms'
import { Wipe } from '@/components/offline-sync'
import { db } from '@/lib/server/supabase'

export const metadata = { title: 'Sign in' }
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; gone?: string }> }) {
  const { next, error, gone } = await searchParams; const open = await (await db()).rpc('setup_open'); if (open.data === true) redirect('/setup')
  return <Door title="Sign in" lead={open.error ? <span className="text-wrong">The database is not answering. If this is a new installation, apply the migrations first.</span> : 'Your progress is stored in your account, so it follows you to any device.'}>
    {gone && <Wipe />}{error && <p className="text-wrong">That link has expired or was already used. Request a new one.</p>}
    <ActionForm action={signIn} submit="Sign in"><input type="hidden" name="next" value={next ?? '/'} /><Field label="Email address" name="email" type="email" autoComplete="username" required /><Field label="Password" name="password" type="password" autoComplete="current-password" required /></ActionForm>
    <p><Link href="/forgot">Forgot your password?</Link></p></Door>
}
