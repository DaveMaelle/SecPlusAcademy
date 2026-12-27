import Link from 'next/link'
import Markdown, { type Components } from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import rehypeSlug from 'rehype-slug'
import remarkDirective from 'remark-directive'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import { visit } from 'unist-util-visit'
import { DiagramView } from './diagram'
import type { Diagram } from '@/lib/content/schema'

const KINDS: Record<string, [string, string]> = { support: ['Supporting knowledge', 'var(--m2)'], advanced: ['Beyond the exam', 'var(--rule-strong)'], bestpractice: ['Current best practice', 'var(--right)'], legacy: ['Legacy, and still on the exam', 'var(--amber-lamp)'], exam: ['Exam focus', 'var(--m5)'], misconception: ['Common misconception', 'var(--wrong)'], ccna: ['From your CCNA', 'var(--m3)'], example: ['Worked example', 'var(--m4)'] }
type Node = { type: string; name?: string; attributes?: Record<string, string>; children: Node[]; value?: string; data?: Record<string, unknown> }
const directives = () => (tree: unknown) => visit(tree as never, (n: Node) => {
  if (n.type === 'containerDirective' && KINDS[n.name!]) { const label = n.children.find((c) => c.data?.directiveLabel); if (label) label.data = { ...label.data, hName: 'aside-title' }; n.data = { hName: 'aside-box', hProperties: { kind: n.name } } }
  else if (n.type === 'leafDirective' && n.name === 'diagram') n.data = { hName: 'diagram-slot', hProperties: { figure: n.attributes?.id } }
  else if (n.type === 'textDirective') { n.type = 'text'; n.value = `:${n.name}`; n.children = [] } // "10:30a" is a time, not a directive
})
const Anchor = ({ href = '', children }: React.ComponentProps<'a'>) => (href.startsWith('/') || href.startsWith('#') ? <Link href={href}>{children}</Link> : <a href={href} rel="noreferrer" target="_blank">{children}</a>)

/** Runs on the server, and on the offline page in the browser. Renders our own reviewed content. Formulas use $$…$$ only, so that "$900 … $9,000" stays money. `official` maps a heading anchor to the official topics it covers. `below` adds something under each main heading. */
export function MarkdownView({ children, official, inline, diagram, link, below }: { children: string; official?: Map<string, string>; below?: (id: string) => React.ReactNode; inline?: boolean; diagram: (id: string) => Diagram | undefined; link?: (p: React.ComponentProps<'a'>) => React.ReactNode }) {
  const heading = (Tag: 'h2' | 'h3') => function Heading({ id, children: c }: { id?: string; children?: React.ReactNode }) { const o = id && official?.get(id); return <><Tag id={id}>{c}</Tag>{o && <p className="!mt-1 font-sans text-sm text-soft">{o}</p>}{Tag === 'h2' && id && below?.(id)}</> }
  const components = {
    a: link ?? Anchor, h2: heading('h2'), h3: heading('h3'), pre: (p: React.ComponentProps<'pre'>) => <pre className="log">{p.children}</pre>, table: (p: React.ComponentProps<'table'>) => <div className="tablewrap" tabIndex={0} role="region" aria-label="Table"><table>{p.children}</table></div>,
    'aside-title': (p: { children?: React.ReactNode }) => <p className="aside-title">{p.children}</p>,
    'aside-box': ({ kind, children: c }: { kind: string; children?: React.ReactNode }) => <section className="aside" style={{ '--edge': KINDS[kind][1] } as React.CSSProperties}><p className="aside-kind">{KINDS[kind][0]}</p>{c}</section>,
    'diagram-slot': ({ node }: { node?: { properties?: { figure?: string } } }) => { const d = diagram(node?.properties?.figure ?? ''); return d ? <DiagramView d={d} /> : null },
    ...(inline ? { p: (p: React.ComponentProps<'p'>) => <>{p.children}</> } : {}),
  } as unknown as Components
  return <Markdown remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: false }], remarkDirective, directives]} rehypePlugins={[rehypeSlug, rehypeKatex]} components={components}>{children}</Markdown>
}
