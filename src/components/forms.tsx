'use client'
import { useActionState } from 'react'
import type { FormState } from '@/app/actions/auth'

export function ActionForm({ action, submit, danger, children, className, encType }: { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; danger?: boolean; children: React.ReactNode; className?: string; encType?: 'multipart/form-data' }) {
  const [state, run, pending] = useActionState(action, null); void encType
  return <form action={run} className={className ?? 'space-y-4'}>{children}
    <div className="flex flex-wrap items-center gap-3"><button className={`btn ${danger ? 'btn-danger' : 'btn-main'}`} disabled={pending}>{pending ? 'Working' : submit}</button>
      <p role="status" className={state?.error ? 'text-wrong' : 'text-right'}>{state?.error ?? state?.ok}</p></div></form>
}
export const Field = ({ label, hint, ...p }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => <div><label htmlFor={p.name} className="mb-1 block">{label}</label><input id={p.name} className="field" {...p} />{hint && <p className="mt-1 text-sm text-soft">{hint}</p>}</div>
