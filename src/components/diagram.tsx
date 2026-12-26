'use client'
import { useState } from 'react'
import type { Diagram } from '@/lib/content/schema'

type Box = { x: number; y: number; w: number; h: number }; type P = [number, number]
const mid = (b: Box): P => [b.x + b.w / 2, b.y + b.h / 2]
/** Where a line from the middle of a box toward a point leaves the box. */
function edge(b: Box, to: P, gap = 3): P { const [cx, cy] = mid(b); const dx = to[0] - cx; const dy = to[1] - cy; if (!dx && !dy) return [cx, cy]; const s = Math.min(dx ? (b.w / 2 + gap) / Math.abs(dx) : Infinity, dy ? (b.h / 2 + gap) / Math.abs(dy) : Infinity); return [cx + dx * s, cy + dy * s] }

export function DiagramView({ d }: { d: Diagram }) {
  const [step, setStep] = useState(-1); const cur = d.steps[step]; const lit = cur && new Set(cur.show); const dim = (id: string) => (lit && !lit.has(id) ? 0.16 : 1); const box = Object.fromEntries(d.nodes.map((n) => [n.id, n])); const mk = `arrow-${d.id}`
  const fill = (t: string) => (t === 'plain' ? 'var(--sheet)' : t === 'muted' ? 'none' : `var(--t-${t})`)
  return <figure className="my-6 max-w-3xl rounded-sm border border-rule bg-sheet font-sans" data-diagram={d.id}>
    <figcaption className="border-b border-rule px-4 py-2.5 text-[0.95rem] font-bold">{d.title}</figcaption>
    <div className="overflow-x-auto p-3"><svg viewBox={`0 0 ${d.width} ${d.height}`} role="img" aria-label={d.alt} className="h-auto w-full min-w-[32rem]">
      <defs><marker id={mk} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="var(--soft)" /></marker></defs>
      {d.zones.map((z) => <g key={z.id} opacity={lit ? (lit.has(z.id) ? 1 : 0.45) : 1}><rect x={z.x} y={z.y} width={z.w} height={z.h} rx="4" fill={fill(z.tone)} fillOpacity="0.55" stroke="var(--rule-strong)" strokeDasharray="5 4" /><text x={z.x + 10} y={z.y + 18} fontSize="12" fontWeight="650" fill="var(--soft)">{z.label}</text></g>)}
      {d.edges.map((e) => { const a = box[e.from]; const b = box[e.to]; const pts: P[] = [edge(a, e.via[0] ?? mid(b)), ...(e.via as P[]), edge(b, e.via.at(-1) as P ?? mid(a))]
        return <g key={e.id} opacity={dim(e.id)}><polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--soft)" strokeWidth={lit?.has(e.id) ? 2.6 : 1.6} strokeDasharray={e.dashed ? '6 5' : undefined} markerEnd={`url(#${mk})`} markerStart={e.both ? `url(#${mk})` : undefined} />{e.label && e.labelAt && <text x={e.labelAt[0]} y={e.labelAt[1]} textAnchor="middle" fontSize="12.5" fill="var(--soft)">{e.label}</text>}</g> })}
      {d.nodes.map((n) => <g key={n.id} opacity={dim(n.id)}><rect x={n.x} y={n.y} width={n.w} height={n.h} rx="4" fill={fill(n.tone)} stroke={lit?.has(n.id) ? 'var(--link)' : 'var(--rule-strong)'} strokeWidth={lit?.has(n.id) ? 2.5 : 1.2} />
        <text x={n.x + n.w / 2} y={n.y + n.h / 2 + (n.sub ? -4 : 5)} textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--ink)">{n.label}</text>{n.sub && <text x={n.x + n.w / 2} y={n.y + n.h / 2 + 15} textAnchor="middle" fontSize="12" fill="var(--soft)">{n.sub}</text>}</g>)}
    </svg></div>
    <p className="px-4 pb-2.5 text-sm text-soft sm:hidden">Swipe the diagram sideways to see all of it.</p>
    {d.steps.length > 0 && <div className="border-t border-rule px-4 py-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Diagram steps"><button className={`btn btn-small ${step < 0 ? 'btn-main' : ''}`} aria-pressed={step < 0} onClick={() => setStep(-1)}>Whole picture</button>{d.steps.map((s, i) => <button key={s.title} className={`btn btn-small ${i === step ? 'btn-main' : ''}`} aria-pressed={i === step} onClick={() => setStep(i)}>{s.title}</button>)}</div>
      <p className="mt-3 min-h-[3.2rem] text-[0.95rem] leading-relaxed" aria-live="polite">{cur ? cur.text : 'Choose a step to follow it through the diagram.'}</p></div>}
  </figure>
}
