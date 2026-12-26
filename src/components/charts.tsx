'use client'
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

type P = { x: string; y: number; n: number }
const axis = { stroke: 'var(--rule-strong)', tick: { fill: 'var(--soft)', fontSize: 12 }, tickLine: false } as const
const Tip = ({ active, payload, label, unit }: { active?: boolean; payload?: { payload: P }[]; label?: string; unit: string }) => (active && payload?.length ? <div className="rounded-sm border border-rule-strong bg-sheet px-3 py-2 text-sm"><b>{label}</b><br />{payload[0].payload.y}{unit}{unit === '%' && `, ${payload[0].payload.n} answers`}</div> : null)
/** One measure per chart, one hue, with the same numbers available as a table. */
export function Chart({ title, note, data, kind, unit = '%' }: { title: string; note?: string; data: P[]; kind: 'line' | 'bar'; unit?: string }) {
  const common = { data, margin: { top: 18, right: 12, bottom: 0, left: -18 } }; const dom: [number, number] | undefined = unit === '%' ? [0, 100] : undefined
  return <figure><figcaption><h2>{title}</h2>{note && <p className="text-sm text-soft">{note}</p>}</figcaption><div className="mt-3 h-56" aria-hidden><ResponsiveContainer width="100%" height="100%">{kind === 'line'
    ? <LineChart {...common}><CartesianGrid vertical={false} stroke="var(--rule)" /><XAxis dataKey="x" {...axis} minTickGap={28} /><YAxis domain={dom} {...axis} axisLine={false} /><Tooltip content={<Tip unit={unit} />} cursor={{ stroke: 'var(--rule-strong)' }} /><Line type="linear" dataKey="y" stroke="var(--m4)" strokeWidth={2} dot={{ r: 4, fill: 'var(--m4)', stroke: 'var(--sheet)', strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} /></LineChart>
    : <BarChart {...common}><CartesianGrid vertical={false} stroke="var(--rule)" /><XAxis dataKey="x" {...axis} minTickGap={4} /><YAxis domain={dom} {...axis} axisLine={false} /><Tooltip content={<Tip unit={unit} />} cursor={{ fill: 'var(--wash)' }} /><Bar dataKey="y" fill="var(--m4)" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>{data.length < 8 && <LabelList dataKey="y" position="top" fill="var(--ink)" fontSize={12} formatter={(v) => `${v}${unit}`} />}</Bar></BarChart>}</ResponsiveContainer></div>
    <details className="mt-1 text-sm"><summary className="cursor-pointer text-soft">Show as a table</summary><table className="grid-table mt-2"><thead><tr><th scope="col">Item</th><th scope="col">Value</th>{unit === '%' && <th scope="col">Answers</th>}</tr></thead><tbody>{data.map((d) => <tr key={d.x}><td>{d.x}</td><td className="num">{d.y}{unit}</td>{unit === '%' && <td className="num">{d.n}</td>}</tr>)}</tbody></table></details></figure>
}
