import { diagramById } from '@/lib/server/content'
import { MarkdownView } from './markdown-view'

export const Prose = (p: { children: string; official?: Map<string, string>; inline?: boolean; below?: (id: string) => React.ReactNode }) => <MarkdownView {...p} diagram={(id) => diagramById.get(id)} />
