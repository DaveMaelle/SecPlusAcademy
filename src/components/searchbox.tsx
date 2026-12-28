'use client'
import { Search } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'

export type Suggestion = { kind: string; title: string; href: string; objective?: string }
/** Suggestions while typing. Enter opens the chosen one, or the page with all results. */
export function SearchBox({ box }: { box: React.RefObject<HTMLInputElement | null> }) {
  const router = useRouter(); const path = usePathname(); const id = useId(); const [q, setQ] = useState(''); const [found, setFound] = useState<{ q: string; hits: Suggestion[] }>({ q: '', hits: [] }); const [at, setAt] = useState(-1); const [open, setOpen] = useState(false); const [was, setWas] = useState(path); const wrap = useRef<HTMLFormElement>(null)
  if (was !== path) { setWas(path); setOpen(false); if (path !== '/search') setQ('') }
  const word = q.trim()
  useEffect(() => { if (word.length < 2) return; const c = new AbortController(); const t = setTimeout(() => { fetch(`/api/search?q=${encodeURIComponent(word)}`, { signal: c.signal }).then(async (r) => { if (r.ok) { setFound({ q: word, hits: await r.json() }); setAt(-1) } }).catch(() => {}) }, 140); return () => { clearTimeout(t); c.abort() } }, [word])
  const hits = word.length > 1 ? found.hits : []; const shown = open && word.length > 1 && !!found.q; const go = (href: string) => { setOpen(false); box.current?.blur(); router.push(href) }; const everything = `/search?q=${encodeURIComponent(word)}`
  const keys = (e: React.KeyboardEvent) => { if (e.key === 'Escape') { if (shown) { e.preventDefault(); setOpen(false) } else box.current?.blur() } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && shown) { e.preventDefault(); const n = hits.length + 1; setAt((i) => (e.key === 'ArrowDown' ? (i + 1) % n : (i <= 0 ? n : i) - 1)) } }
  return <form ref={wrap} role="search" className="relative w-full max-w-md" onBlur={(e) => { if (!wrap.current?.contains(e.relatedTarget)) setOpen(false) }} onSubmit={(e) => { e.preventDefault(); if (word) go(shown && at >= 0 && at < hits.length ? hits[at].href : everything) }}>
    <Search size={18} className="pointer-events-none absolute left-3.5 top-3 text-soft" aria-hidden />
    <input ref={box} type="search" role="combobox" aria-label="Search lessons, topics and acronyms" aria-expanded={shown} aria-controls={`${id}-l`} aria-autocomplete="list" aria-activedescendant={shown && at >= 0 ? `${id}-${at}` : undefined} autoComplete="off" placeholder="Search lessons, ports, acronyms" className="field !rounded-sm !border-rule !pl-10.5 hover:!border-rule-strong" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} onKeyDown={keys} />
    <kbd aria-hidden className={`pointer-events-none absolute right-3 top-2.5 rounded-md border border-rule bg-raise px-2 font-sans text-sm text-soft ${q ? 'hidden' : ''}`}>/</kbd>
    <div className={`absolute inset-x-0 top-[calc(100%+0.55rem)] z-30 overflow-hidden rounded-lg border border-rule bg-sheet shadow-[var(--lift)] ${shown ? '' : 'hidden'}`}><ul id={`${id}-l`} role="listbox" aria-label="Suggestions" className="pt-1">{hits.map((h, i) => <li key={h.href + h.title} id={`${id}-${i}`} role="option" aria-selected={at === i} onPointerMove={() => setAt(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => go(h.href)} className={`flex cursor-pointer items-baseline justify-between gap-4 px-4 py-2.5 ${at === i ? 'bg-wash' : ''}`}><span className="min-w-0 truncate font-semibold">{h.title}</span><span className="shrink-0 text-sm text-soft">{h.kind}{h.objective && ` ${h.objective}`}</span></li>)}
      <li id={`${id}-${hits.length}`} role="option" aria-selected={at === hits.length} onPointerMove={() => setAt(hits.length)} onPointerDown={(e) => e.preventDefault()} onClick={() => go(everything)} className={`cursor-pointer px-4 py-2.5 text-link ${hits.length ? 'border-t border-rule' : ''} ${at === hits.length ? 'bg-wash' : ''}`}>{hits.length ? `All results for “${word}”` : `No suggestion. Search everywhere for “${word}”`}</li></ul></div></form>
}
