'use client'
import { useActionState, useId } from 'react'
import type { FormState } from '@/app/actions/auth'

export function ActionForm({ action, submit, danger, children, className }: { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; danger?: boolean; children: React.ReactNode; className?: string }) {
  const [state, run, pending] = useActionState(action, null)
  return <form action={run} className={className ?? 'space-y-4'}>{children}
    <div className="flex flex-wrap items-center gap-3"><button className={`btn ${danger ? 'btn-danger' : 'btn-main'}`} disabled={pending}>{pending ? 'Working' : submit}</button>
      <p role="status"><span className={state?.error ? 'text-wrong' : 'text-right'}>{state?.error ?? state?.ok}</span></p></div></form>
}
export function Field({ label, hint, ...p }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId() // a page can hold several fields with the same name, such as "confirm"
  return <div><label htmlFor={id} className="mb-1 block">{label}</label><input id={id} aria-describedby={hint && `${id}-h`} className="field" {...p} />{hint && <p id={`${id}-h`} className="mt-1 text-sm text-soft">{hint}</p>}</div>
}
