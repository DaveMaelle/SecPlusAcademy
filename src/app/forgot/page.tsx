import Link from 'next/link'
import { requestReset } from '../actions/auth'
import { Door } from '@/components/door'
import { ActionForm, Field } from '@/components/forms'

export const metadata = { title: 'Reset password' }
export default function Forgot() { return <Door title="Reset your password" lead="You will get a link by email. After you open it, choose a new password in Settings."><ActionForm action={requestReset} submit="Send reset link"><Field label="Email address" name="email" type="email" autoComplete="username" required /></ActionForm><p><Link href="/login">Back to sign in</Link></p></Door> }
