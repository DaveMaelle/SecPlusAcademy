'use client'
import { Activity, BookOpen, Bookmark, CalendarDays, Calculator, CircleGauge, CloudDownload, FilePenLine, FlaskConical, Gauge, Layers, ListChecks, Menu, MessageCircleQuestionMark, Network, NotebookPen, PencilLine, Search, Settings, SquareCheckBig, Timer, WholeWord, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

const LINKS = [['/', 'Dashboard', Gauge], ['/plan', 'Study plan', CalendarDays], ['/curriculum', 'Curriculum', BookOpen], ['/practice', 'Practice questions', ListChecks], ['/exams', 'Exam simulator', Timer], ['/labs', 'Labs and PBQs', FlaskConical], ['/flashcards', 'Flashcards', Layers], ['/acronyms', 'Acronyms', WholeWord], ['/ports', 'Ports trainer', Network], ['/risk', 'Risk calculator', Calculator], ['/mistakes', 'Mistake notebook', PencilLine], ['/tutor', 'Tutor', MessageCircleQuestionMark], ['/notes', 'Notes', NotebookPen], ['/bookmarks', 'Bookmarks', Bookmark], ['/analytics', 'Analytics', Activity], ['/readiness', 'Exam readiness', CircleGauge], ['/coverage', 'Curriculum coverage', SquareCheckBig], ['/offline', 'Offline study', CloudDownload], ['/settings', 'Settings', Settings]] as const
const OWNER = [['/editor', 'Content editor', FilePenLine]] as const
export function Nav({ owner }: { owner?: boolean }) {
  const path = usePathname(); const router = useRouter(); const [open, setOpen] = useState(false); const [at, setAt] = useState(path); const box = useRef<HTMLInputElement>(null)
  if (at !== path) { setAt(path); setOpen(false) }
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); setOpen(true); setTimeout(() => box.current?.focus()) } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  const on = (h: string) => (h === '/' ? path === '/' : path.startsWith(h) || (h === '/curriculum' && path.startsWith('/lessons')))
  return <div className="chrome border-rule lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-r">
    <div className="flex items-center justify-between border-b border-rule bg-sheet px-4 py-2.5 lg:border-0 lg:bg-transparent lg:px-5 lg:pt-6"><Link href="/" className="font-extrabold tracking-tight text-ink no-underline">Security+ Academy</Link><button className="btn btn-small lg:hidden" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>{open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}{open ? 'Close' : 'Menu'}</button></div>
    <div id="nav" className={`${open ? 'block' : 'hidden'} px-3 pb-6 lg:block`}>
      <form role="search" className="relative my-3" onSubmit={(e) => { e.preventDefault(); const q = box.current?.value.trim(); if (q) router.push(`/search?q=${encodeURIComponent(q)}`) }}><Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-soft" aria-hidden /><input ref={box} type="search" aria-label="Search lessons, topics and acronyms" placeholder="Search  ( / )" className="field !pl-9" /></form>
      <nav aria-label="Main"><ul>{[...LINKS.slice(0, -1), ...(owner ? OWNER : []), ...LINKS.slice(-1)].map(([h, t, Icon]) => <li key={h}><Link href={h} aria-current={on(h) ? 'page' : undefined} className={`flex min-h-10 items-center gap-3 rounded-sm px-3 text-[0.95rem] no-underline ${on(h) ? 'bg-wash font-bold text-ink' : 'text-soft hover:text-ink'}`}><Icon size={17} aria-hidden />{t}</Link></li>)}</ul></nav></div></div>
}
export const Crumbs = ({ trail }: { trail: [string, string?][] }) => <nav aria-label="Breadcrumb" className="chrome mb-3 text-sm"><ol className="flex flex-wrap gap-x-2 text-soft">{trail.map(([t, h], i) => <li key={t} className="flex gap-2">{i > 0 && <span aria-hidden>/</span>}{h ? <Link href={h}>{t}</Link> : <span aria-current="page">{t}</span>}</li>)}</ol></nav>
