'use client'
import { useState } from 'react'
import { deleteRow } from '@/app/actions/study'
export function DeleteButton({ table, id, label }: { table: 'notes' | 'bookmarks'; id: string; label: string }) { const [err, setErr] = useState(false); return <button className="btn btn-small" aria-label={label} onClick={async () => { try { await deleteRow(table, id) } catch { setErr(true) } }}>{err ? 'Not removed. Try again' : 'Remove'}</button> }
