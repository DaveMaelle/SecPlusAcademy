'use client'
import { Activity, BookOpen, Bookmark, Calculator, CalendarDays, CircleGauge, CloudDownload, FilePenLine, FlaskConical, Layers, LayoutDashboard, ListChecks, MessageCircleQuestionMark, Network, NotebookPen, RotateCcw, Settings, SquareCheckBig, Timer, WholeWord, type LucideIcon } from 'lucide-react'
import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

type Item = readonly [href: string, name: string, icon: LucideIcon]
export const GROUPS: readonly (readonly [string, readonly Item[]])[] = [
  ['Study', [['/', 'Dashboard', LayoutDashboard], ['/plan', 'Study plan', CalendarDays], ['/curriculum', 'Curriculum', BookOpen]]],
  ['Practice', [['/practice', 'Practice questions', ListChecks], ['/exams', 'Exam simulator', Timer], ['/labs', 'Labs and PBQs', FlaskConical], ['/flashcards', 'Flashcards', Layers], ['/mistakes', 'Mistake notebook', RotateCcw]]],
  ['Look up', [['/acronyms', 'Acronyms', WholeWord], ['/ports', 'Ports trainer', Network], ['/risk', 'Risk calculator', Calculator], ['/tutor', 'Tutor', MessageCircleQuestionMark]]],
  ['Progress', [['/analytics', 'Analytics', Activity], ['/readiness', 'Exam readiness', CircleGauge], ['/coverage', 'Curriculum coverage', SquareCheckBig]]],
  ['Yours', [['/notes', 'Notes', NotebookPen], ['/bookmarks', 'Bookmarks', Bookmark]]],
]
export const MORE: readonly Item[] = [['/settings', 'Settings', Settings], ['/offline', 'Offline study', CloudDownload]]; export const OWNER: readonly Item[] = [['/editor', 'Content editor', FilePenLine]]
export const SHORTCUTS: [string, string][] = [['/', 'Search'], ['[', 'Fold or unfold the sidebar'], ['?', 'Show this list'], ['1 to 6', 'Choose an answer in practice and exams'], ['Space', 'Show the answer of a flashcard'], ['1 to 4', 'Rate a flashcard: again, hard, good, easy'], ['Esc', 'Leave reading mode, or close a window'], ['Tab and Enter', 'Reach and use every control']]
export const isOn = (path: string, h: string) => (h === '/' ? path === '/' : path.startsWith(h) || (h === '/curriculum' && path.startsWith('/lessons')))

/** Six ports, one lit: the same sign as the patch panel on the dashboard. */
export const Sign = ({ size = 30 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden className="shrink-0"><rect width="30" height="30" rx="8" fill="#372f85" />{[6, 12.5, 19].map((x, i) => [8.5, 16].map((y, j) => <rect key={`${x}${y}`} x={x} y={y} width="5" height="5.5" rx="1.4" fill={i === 2 && j === 0 ? '#ff9436' : '#b9b1f5'} opacity={i === 2 && j === 0 ? 1 : 0.85 - i * 0.12 - j * 0.14} />))}</svg>
/** Says at once that a click was heard, while the next page is still being prepared. */
const Waiting = () => { const { pending } = useLinkStatus(); return <span aria-hidden className={`ml-auto size-1.5 shrink-0 rounded-full bg-act transition-opacity delay-100 ${pending ? 'opacity-100' : 'opacity-0'}`} /> }

export function NavList({ owner, all, onPick }: { owner?: boolean; all?: boolean; onPick?: () => void }) {
  const path = usePathname(); const [tip, setTip] = useState<{ name: string; y: number } | null>(null)
  // In the folded sidebar the names are invisible, so pointing at an icon or reaching it with Tab shows its name.
  const show = (name: string) => (e: React.SyntheticEvent<HTMLElement>) => { const s = e.currentTarget.querySelector('.side-name'); const b = e.currentTarget.getBoundingClientRect(); setTip(s && getComputedStyle(s).opacity === '0' ? { name, y: b.top + b.height / 2 } : null) }
  const groups = all ? [...GROUPS, ['App', [...MORE, ...(owner ? OWNER : [])]] as const] : GROUPS
  return <><nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pb-6 [scrollbar-color:var(--night-rule)_transparent] [scrollbar-width:thin]" onScroll={() => setTip(null)}>{groups.map(([title, items]) => <div key={title} className="pt-2.5"><p className="side-name whitespace-nowrap px-7 pb-0.5 text-[0.82rem] text-night-soft">{title}</p>
    <ul className="space-y-0.5 px-3">{items.map(([h, name, Icon]) => { const on = isOn(path, h); return <li key={h}><Link href={h} aria-current={on ? 'page' : undefined} onClick={onPick} onPointerEnter={show(name)} onPointerLeave={() => setTip(null)} onFocus={show(name)} onBlur={() => setTip(null)}
      className={`flex min-h-9 items-center gap-3.5 max-md:min-h-11 rounded-sm px-4 no-underline transition-colors duration-150 hover:no-underline ${on ? 'bg-[var(--tab)] font-semibold text-[var(--tab-ink)]' : 'text-night-soft hover:bg-night-up hover:text-night-ink'}`}><Icon size={19} strokeWidth={on ? 2.3 : 1.9} aria-hidden className="shrink-0" /><span className="side-name whitespace-nowrap">{name}</span><Waiting /></Link></li> })}</ul></div>)}</nav>
    {tip && <div aria-hidden className="pointer-events-none fixed left-[5.1rem] z-50 -translate-y-1/2 rounded-md bg-ink px-2.5 py-1 text-sm font-semibold text-paper" style={{ top: tip.y }}>{tip.name}</div>}</>
}
export const Crumbs = ({ trail }: { trail: [string, string?][] }) => <nav aria-label="Breadcrumb" className="chrome mb-3 text-[0.925rem]"><ol className="flex flex-wrap gap-x-2 text-soft">{trail.map(([t, h], i) => <li key={t} className="flex gap-2">{i > 0 && <span aria-hidden>/</span>}{h ? <Link href={h}>{t}</Link> : <span aria-current="page">{t}</span>}</li>)}</ol></nav>
