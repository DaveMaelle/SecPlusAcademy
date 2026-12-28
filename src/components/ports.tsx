'use client'
import { useMemo, useState } from 'react'
import type { PortDrill, Protocol } from '@/lib/content/schema'
import { Rich } from './rich'
import { Choice, Tabs } from './ui'

const GROUPS = { web: 'Web', files: 'Files', mail: 'Email', remote: 'Remote access', name: 'Names, addresses, time', dir: 'Directory and login', mgmt: 'Management and logs', vpn: 'Tunnels and VPN', voice: 'Voice and video', data: 'Databases and industry' } as const
const LEVEL = { secure: ['Secure', 'right'], insecure: ['Insecure', 'wrong'], depends: ['Depends on version and settings', 'amber'] } as const
const LABELS = [['purpose', 'What it does'], ['protection', 'Encryption and authentication'], ['alternative', 'Use instead, or in this form'], ['use', 'Where it is used'], ['risk', 'Risk'], ['firewall', 'In the firewall'], ['exam', 'In the exam'], ['ccna', 'What you know from the CCNA'], ['note', 'Good to know']] as const
const ports = (p: Protocol) => { const by = new Map<string, string[]>(); p.ports.forEach((x) => { const l = by.get(x.transport) ?? []; if (!l.includes(x.port)) l.push(x.port); by.set(x.transport, l) }); return [...by].map(([t, l]) => `${t} ${l.join(', ')}`).join('; ') || 'No fixed port' }
const mix = <T,>(xs: T[]) => xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1])

export function Ports({ rows, drills, start }: { rows: Protocol[]; drills: PortDrill[]; start: string }) {
  const [tab, setTab] = useState<'list' | 'quiz' | 'drills'>('list')
  return <div className="space-y-5"><Tabs label="Part of the trainer" value={tab} onChange={setTab} items={[['list', 'Reference'], ['quiz', 'Quiz me'], ['drills', `Exercises (${drills.length})`]]} />
    {tab === 'list' ? <List rows={rows} start={start} /> : tab === 'quiz' ? <Quiz rows={rows} /> : <Drills drills={drills} />}</div>
}
function List({ rows, start }: { rows: Protocol[]; start: string }) {
  const [q, setQ] = useState(start); const [g, setG] = useState(''); const [bad, setBad] = useState(false); const n = q.trim().toLowerCase()
  const hits = rows.filter((p) => (!g || p.group === g) && (!bad || p.level === 'insecure') && (!n || (/^\d+$/.test(n) ? p.ports.some((x) => x.port === n) : `${p.name} ${p.full} ${p.purpose}`.toLowerCase().includes(n))))
  return <div className="space-y-4"><div className="flex flex-wrap items-end gap-x-4 gap-y-3"><div className="min-w-[min(15rem,100%)] flex-1"><label htmlFor="pq">Find a protocol or a port number</label><input id="pq" type="search" className="field mt-1" value={q} onChange={(e) => setQ(e.target.value)} /></div><div><label htmlFor="pg">Group</label><select id="pg" className="field mt-1" value={g} onChange={(e) => setG(e.target.value)}><option value="">All</option>{Object.entries(GROUPS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div><label className="chip !min-h-11"><input type="checkbox" className="size-4" checked={bad} onChange={(e) => setBad(e.target.checked)} />Only insecure protocols</label></div>
    <p role="status" className="num text-soft">{hits.length} of {rows.length}</p>
    {hits.length > 0 && <ul className="list">{hits.map((p) => <li key={p.id} className="py-3.5"><details className="fold" open={hits.length === 1}><summary><span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-1"><b className="min-w-36">{p.name}</b><span className="num min-w-[min(13rem,100%)] flex-1">{ports(p)}</span><span className="tag" data-t={LEVEL[p.level][1]}>{LEVEL[p.level][0]}</span></span></summary>
      <div className="mt-4 max-w-prose space-y-2.5"><p className="text-soft">{p.full}. {GROUPS[p.group]}.</p>{p.ports.length > 1 && <ul className="list-disc pl-5">{p.ports.map((x) => <li key={x.transport + x.port + (x.note ?? '')}><b>{x.transport} {x.port}</b>{x.note && `: ${x.note}`}</li>)}</ul>}{LABELS.map(([k, l]) => p[k] && <p key={k}><b>{l}:</b> <Rich>{p[k]!}</Rich></p>)}</div></details></li>)}</ul>}{!hits.length && <p className="panel">Nothing matches. A port that is not listed here may still be in use. Check the registry of IANA.</p>}</div>
}
type Mode = 'port' | 'name' | 'level'
function Quiz({ rows }: { rows: Protocol[] }) {
  const pool = useMemo(() => rows.filter((p) => p.ports.length), [rows]); const [mode, setMode] = useState<Mode>('port'); const [n, setN] = useState(0); const [score, setScore] = useState(0); const [pick, setPick] = useState<string | null>(null)
  const deal = (m: Mode) => {
    if (m === 'level') { const a = rows[Math.floor(Math.random() * rows.length)]; return { a, ask: a.name, right: LEVEL[a.level][0] as string, opts: Object.values(LEVEL).map((x) => x[0] as string) } }
    const a = pool[Math.floor(Math.random() * pool.length)]; const mine = new Set(a.ports.map((x) => x.transport + x.port))
    // A wrong answer must really be wrong: SSH and SFTP share a port, so one is never offered against the other.
    const apart = pool.filter((p) => p !== a && ports(p) !== ports(a) && !p.ports.some((x) => mine.has(x.transport + x.port))); const near = mix(apart.filter((p) => p.group === a.group)).slice(0, 2); const seen = new Set([ports(a)]); const others: Protocol[] = []
    for (const p of [...near, ...mix(apart)]) if (others.length < 3 && !others.includes(p) && !seen.has(ports(p))) { others.push(p); seen.add(ports(p)) }
    return m === 'port' ? { a, ask: a.name, right: ports(a), opts: mix([a, ...others].map(ports)) } : { a, ask: ports(a), right: a.name, opts: mix([a, ...others].map((p) => p.name)) }
  }
  const [q, setQ] = useState(() => deal('port')); const next = (m = mode) => { setQ(deal(m)); setPick(null) }; const ask = { port: 'Which port or ports?', name: 'Which protocol?', level: 'How secure is it as it stands?' }[mode]
  return <div className="panel max-w-3xl"><Tabs label="Kind of question" value={mode} onChange={(k) => { setMode(k); next(k) }} items={[['port', 'Protocol to port'], ['name', 'Port to protocol'], ['level', 'How secure?']]} />
    <p className="num mt-4 text-soft">{score} of {n} right. This quiz is for warming up and is not saved. The flashcards of objective 4.5 schedule the ports for you.</p><p className="mt-5">{ask}</p><p className="mb-4 text-2xl font-bold">{q.ask}</p><div className="space-y-2">{q.opts.map((o) => <Choice key={o} text={o} state={!pick ? 'open' : o === q.right ? 'right' : o === pick ? 'wrong' : 'other'} onClick={() => { setPick(o); setN(n + 1); if (o === q.right) setScore(score + 1) }} />)}</div>
    {pick && <div className="mt-4 space-y-3" role="status"><p><b>{q.a.name}</b> ({q.a.full}), {ports(q.a)}. {q.a.protection} {q.a.note && <Rich>{q.a.note}</Rich>}</p><button className="btn btn-main" autoFocus onClick={() => next()}>Next</button></div>}</div>
}
const KIND = { rule: 'Firewall rule', flow: 'Packet flow', choice: 'Choice of protocol' }
function Drills({ drills }: { drills: PortDrill[] }) {
  const [i, setI] = useState(0); const [picks, setPicks] = useState<Record<string, number>>({}); const d = drills[i]; const pick = picks[d.id]; const order = useMemo(() => mix(d.options.map((_, k) => k)), [d]); const right = drills.filter((x) => x.options[picks[x.id]]?.ok).length
  return <div className="panel max-w-3xl"><p className="num flex flex-wrap items-center gap-x-3 gap-y-1 text-soft"><span className="tag" data-t="link">{KIND[d.kind]}</span><span>Exercise {i + 1} of {drills.length}</span><span>{right} of {Object.keys(picks).length} right</span></p><h2 className="mb-2 mt-3">{d.title}</h2><p>{d.prompt}</p>{d.log && <pre className="log my-4 overflow-x-auto" tabIndex={0} aria-label="Data for this exercise">{d.log}</pre>}
    <div className="mt-4 space-y-2">{order.map((k) => <Choice key={k} text={d.options[k].text} state={pick === undefined ? 'open' : d.options[k].ok ? 'right' : k === pick ? 'wrong' : 'other'} onClick={() => setPicks({ ...picks, [d.id]: k })} />)}</div>
    {pick !== undefined && <ul className="mt-4 space-y-2" role="status">{order.map((k) => <li key={k}><b>{d.options[k].text}:</b> {d.options[k].why}</li>)}</ul>}
    <div className="mt-5 flex gap-3"><button className="btn" disabled={!i} onClick={() => setI(i - 1)}>Previous</button><button className={`btn ${pick !== undefined ? 'btn-main' : ''}`} disabled={i === drills.length - 1} onClick={() => setI(i + 1)}>Next exercise</button></div></div>
}
