import type { Practical } from '@/lib/content/schema'
import { diagramById } from '@/lib/server/content'
import { DiagramView } from './diagram'
import { Prose } from './markdown'

export const Evidence = ({ p }: { p: Practical }) => <div className="space-y-6"><div className="read !text-[1.05rem]"><Prose>{p.scenario}</Prose></div>{p.evidence.map((e) => <section key={e.title}><h3 className="mb-2">{e.title}</h3>{e.type === 'table' ? <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={e.title}><table className="grid-table min-w-[34rem]"><thead><tr>{e.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{e.rows.map((r) => <tr key={r.join()}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody></table></div> : <pre className={e.type === 'text' ? 'log whitespace-pre-wrap!' : 'log'} tabIndex={0}>{e.body}</pre>}</section>)}{p.diagram && <DiagramView d={diagramById.get(p.diagram)!} />}</div>
