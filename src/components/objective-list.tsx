'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Bar, Objective } from './ui'

export type ObjectiveRow = { id: string; title: string; score: number; state: React.ReactNode; read: number; lessons: number; asked: number }
/** The objectives with filters by domain. The tabs change what is listed, nothing is loaded again. */
export function ObjectiveList({ rows, domains }: { rows: ObjectiveRow[]; domains: { id: string; title: string }[] }) {
  const [d, setD] = useState(''); const [all, setAll] = useState(false); const mine = rows.filter((r) => !d || r.id[0] === d); const shown = d || all ? mine : mine.slice(0, 7); const name = domains.find((x) => x.id[0] === d)
  return <section aria-labelledby="ob"><div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2"><h2 id="ob">Your objectives</h2><div className="tabs" role="group" aria-label="Show the objectives of">{[['', 'All'], ...domains.map((x) => [x.id[0], `Domain ${x.id[0]}`])].map(([k, t]) => <button key={k} className="tab" aria-pressed={d === k} onClick={() => setD(k)}>{t}</button>)}</div></div>
    {name && <p className="mb-3 text-soft">{name.id} {name.title}</p>}<ul className="list">{shown.map((r) => <li key={r.id} className="row grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-2 py-3.5 md:grid-cols-[minmax(0,1fr)_11rem_9rem_auto] lg:gap-x-8"><div className="flex min-w-0 items-baseline gap-3 max-md:col-span-2"><Objective o={r.id} /><div className="min-w-0"><Link href={`/curriculum/${r.id}`} className="line-clamp-2 font-semibold leading-snug text-ink">{r.title}</Link><p className="num text-[0.9rem] text-soft">{r.read} of {r.lessons} lesson{r.lessons === 1 ? '' : 's'} read, {r.asked} question{r.asked === 1 ? '' : 's'} answered</p></div></div>
      <span className="max-md:order-3">{r.state}</span><div className="max-md:hidden"><p className="num mb-1 text-[0.9rem] text-soft">{Math.round(r.score * 100)}% mastery</p><Bar value={r.score} thin /></div><Link href={`/practice?objective=${r.id}&n=10`} className="btn btn-small max-md:order-4" aria-label={`Practice objective ${r.id}`}>Practice</Link></li>)}</ul>
    {!d && mine.length > 7 && <button className="btn btn-small mt-3" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${mine.length} objectives`}</button>}</section>
}
