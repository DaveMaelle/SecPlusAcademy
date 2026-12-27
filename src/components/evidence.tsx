import type { Practical } from '@/lib/content/schema'
import { diagramById } from '@/lib/server/content'
import { LogConsole, TableConsole } from './console'
import { DiagramView } from './diagram'
import { Prose } from './markdown'

export const Evidence = ({ p }: { p: Practical }) => <div className="space-y-6"><div className="read !text-[1.05rem]"><Prose>{p.scenario}</Prose></div>{p.evidence.map((e) => (e.type === 'table' ? <TableConsole key={e.title} title={e.title} columns={e.columns} rows={e.rows} /> : e.type === 'log' ? <LogConsole key={e.title} title={e.title} body={e.body} /> : <section key={e.title}><h3 className="mb-2">{e.title}</h3><pre className="log whitespace-pre-wrap!" tabIndex={0}>{e.body}</pre></section>))}{p.diagram && <DiagramView d={diagramById.get(p.diagram)!} />}</div>
