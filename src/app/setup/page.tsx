import { redirect } from 'next/navigation'
import { createOwner } from '../actions/auth'
import { Door } from '@/components/door'
import { ActionForm, Field } from '@/components/forms'
import { db } from '@/lib/server/supabase'

export const metadata = { title: 'Set up' }
export default async function Setup() {
  const open = await (await db()).rpc('setup_open'); if (open.data === false) redirect('/login')
  return <Door title="Create the owner account" lead="This page works once. After your account exists, registration closes for everybody else.">
    <ActionForm action={createOwner} submit="Create account"><Field label="Email address" name="email" type="email" autoComplete="username" required /><Field label="Password" hint="At least 12 characters. A password manager is the easiest way." name="password" type="password" autoComplete="new-password" minLength={12} required /><Field label="Password again" name="confirm" type="password" autoComplete="new-password" minLength={12} required /></ActionForm></Door>
}
