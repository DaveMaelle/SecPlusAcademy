import { Sign } from './nav'
import { coverage, manifest } from '@/lib/server/content'

/** The pages before the app: the form on one side, and on the other the exam as a rack, one row for each objective and one unlit port for each official topic. */
export const Door = ({ title, lead, children }: { title: string; lead?: React.ReactNode; children: React.ReactNode }) => <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
  <div className="mx-auto flex w-full max-w-md flex-col justify-center gap-6 px-5 py-10 sm:px-0"><p className="flex items-center gap-3 text-lg font-bold tracking-tight"><Sign size={36} />Security+ Academy</p><div className="mt-4"><h1>{title}</h1>{lead && <p className="mt-2 text-soft">{lead}</p>}</div>{children}</div>
  <aside className="night hidden flex-col justify-center overflow-hidden px-12 py-12 lg:flex xl:px-20" aria-label="About the exam"><p className="max-w-md text-[1.75rem] font-bold leading-tight tracking-tight">{manifest.counts.topics} exam topics, one port for each.</p><p className="mt-3 max-w-md text-night-soft">They light up as you learn.</p><Rack /></aside></main>
const ROWS = manifest.domains.flatMap((d, i) => d.objectives.map((o) => ({ id: o.id, n: coverage.objectives.find((c) => c.id === o.id)!.topics, gap: i * 14 }))).map((r, k) => ({ ...r, y: 6 + k * 17 + r.gap }))
/** Each row is a single dashed line, so the picture weighs almost nothing. */
const Rack = () => <svg viewBox="0 0 620 540" className="mt-10 w-full max-w-[38rem]" aria-hidden>{ROWS.map((r) => <g key={r.id}><text x="0" y={r.y + 4} fill="var(--night-soft)" fontSize="11.5" className="num">{r.id}</text><line x1="34" x2={34 + r.n * 10 - 3.5} y1={r.y} y2={r.y} stroke="#6258b4" strokeWidth="6.5" strokeDasharray="6.5 3.5" /></g>)}</svg>
