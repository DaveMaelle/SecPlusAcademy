'use client'
import { startTransition, useActionState, useEffect, useId, useRef } from 'react'
import type { FormState } from '@/app/actions/auth'

export function ActionForm({ action, submit, danger, look = 'main', children, className }: { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; danger?: boolean; look?: 'main' | 'tint' | 'plain'; children: React.ReactNode; className?: string }) {
  const [state, run, pending] = useActionState(action, null); const form = useRef<HTMLFormElement>(null)
  // React empties a form after its action, also after an error. Submitting by hand keeps what was typed. Only secrets and files are cleared.
  useEffect(() => { if (state?.ok) form.current?.querySelectorAll<HTMLInputElement>('input[type=password], input[type=file], input[name=confirm]').forEach((i) => { i.value = '' }) }, [state])
  return <form ref={form} action={run} onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)) }} className={className ?? 'space-y-4'}>{children}
    <div className="flex flex-wrap items-center gap-3"><button className={`btn ${danger ? 'btn-danger' : look === 'plain' ? '' : `btn-${look}`}`} disabled={pending}>{pending ? 'Working' : submit}</button>
      <p role="status"><span className={state?.error ? 'text-wrong' : 'text-right'}>{state?.error ?? state?.ok}</span></p></div></form>
}
export function Field({ label, hint, ...p }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId() // a page can hold several fields with the same name, such as "confirm"
  return <div><label htmlFor={id} className="mb-1.5 block">{label}</label><input id={id} aria-describedby={hint && `${id}-h`} className="field" {...p} />{hint && <p id={`${id}-h`} className="mt-1 text-sm text-soft">{hint}</p>}</div>
}
