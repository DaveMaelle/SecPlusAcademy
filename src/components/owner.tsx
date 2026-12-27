'use client'
import Link from 'next/link'
import { createContext, use } from 'react'

/** True for the account that owns this installation. It only decides which links to show: the server checks every request itself. */
export const OwnerContext = createContext(false)
export function EditLink({ kind, id }: { kind: string; id: string }) { return use(OwnerContext) ? <Link className="text-sm text-soft" href={`/editor/${kind}/${id}`}>Edit</Link> : null }
