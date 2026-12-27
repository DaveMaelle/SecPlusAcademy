'use client'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useId, useState } from 'react'

/** Evidence in labs and PBQs that behaves a little like the tool it imitates: tables sort and filter, logs filter. It is data from the exercise, not a real system. */
const value = (s: string) => { const n = Number(s.replace(/[$,%\s]/g, '')); return s.trim() && Number.isFinite(n) ? n : null }
export const compare = (a: string, b: string) => { const x = value(a); const y = value(b); return x !== null && y !== null ? x - y : a.localeCompare(b, 'en', { numeric: true }) }
export const matches = (line: string, q: string) => q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => (w.startsWith('-') && w.length > 1 ? !line.toLowerCase().includes(w.slice(1)) : line.toLowerCase().includes(w)))
const Bar = ({ title, q, setQ, shown, all }: { title: string; q: string; setQ: (q: string) => void; shown: number; all: number }) => { const id = useId(); return <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule bg-wash px-3 py-2"><h3 className="!text-base">{title}</h3>{all >= 6 && <div className="flex items-center gap-3"><p role="status" className="num text-sm text-soft">{q ? `${shown} of ${all}` : ''}</p><label htmlFor={id} className="sr-only">Filter: {title}</label><input id={id} type="search" className="field !min-h-9 !w-44 !py-1 text-sm" placeholder="Filter, or -word" value={q} onChange={(e) => setQ(e.target.value)} /></div>}</div> }
export function TableConsole({ title, columns, rows }: { title: string; columns: string[]; rows: string[][] }) {
  const [q, setQ] = useState(''); const [by, setBy] = useState<{ c: number; down: boolean } | null>(null); const list = rows.filter((r) => matches(r.join(' '), q)); const view = by ? [...list].sort((a, b) => compare(a[by.c], b[by.c]) * (by.down ? -1 : 1)) : list
  return <section className="border border-rule-strong bg-sheet"><Bar title={title} q={q} setQ={setQ} shown={list.length} all={rows.length} /><div className="overflow-x-auto px-3 pb-2" tabIndex={0} role="region" aria-label={title}><table className="grid-table min-w-[34rem]"><thead><tr>{columns.map((c, i) => <th key={c} scope="col" aria-sort={by?.c === i ? (by.down ? 'descending' : 'ascending') : undefined}>{rows.length >= 4 ? <button type="button" className="inline-flex items-center gap-1 font-[inherit] hover:text-ink" onClick={() => setBy(by?.c !== i ? { c: i, down: false } : by.down ? null : { c: i, down: true })}>{c}{by?.c === i && (by.down ? <ArrowDown size={13} aria-hidden /> : <ArrowUp size={13} aria-hidden />)}</button> : c}</th>)}</tr></thead><tbody>{view.map((r) => <tr key={r.join()}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody></table>{!view.length && <p className="py-3 text-soft">No row contains that.</p>}</div></section>
}
export function LogConsole({ title, body }: { title: string; body: string }) {
  const [q, setQ] = useState(''); const lines = body.replace(/\n$/, '').split('\n'); const list = q ? lines.filter((l) => matches(l, q)) : lines
  return <section className="border border-rule-strong"><Bar title={title} q={q} setQ={setQ} shown={list.length} all={lines.length} /><pre className="log !rounded-none !border-0" tabIndex={0} aria-label={title}>{list.join('\n') || 'No line contains that.'}</pre></section>
}
