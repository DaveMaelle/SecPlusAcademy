'use client'
import { useState } from 'react'
import { saveMistakeNote } from '@/app/actions/study'
export function MistakeNote({ id, note, resolved }: { id: string; note: string; resolved: boolean }) {
  const [v, setV] = useState(note); const [msg, setMsg] = useState(''); const save = async (r: boolean) => { try { await saveMistakeNote(id, v, r); setMsg('Saved') } catch { setMsg('Not saved. Try again.') } }
  return <div className="max-w-xl"><label htmlFor={`m-${id}`}>Why did I choose that?</label><textarea id={`m-${id}`} className="field mt-1 !min-h-16" value={v} onChange={(e) => setV(e.target.value)} /><div className="mt-2 flex flex-wrap items-center gap-2"><button className="btn btn-small" onClick={() => save(resolved)}>Save note</button><button className="btn btn-small" onClick={() => save(!resolved)}>{resolved ? 'Open again' : 'Mark as understood'}</button><span role="status" className="text-sm text-soft">{msg}</span></div></div>
}
