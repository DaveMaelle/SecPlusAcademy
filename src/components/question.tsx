'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ReportButton } from './lesson-tools'
import { ExplainButtons } from './tutor'
import { answerQuestion } from '@/app/actions/study'
import { CONFIDENCE, LEVELS } from '@/lib/modes'
import type { Feedback, PublicQuestion } from '@/lib/server/content'

type Q = Omit<PublicQuestion, 'scenario'> & { scenario?: React.ReactNode }
export function Choices({ q, picked, onPick, fb, disabled, keys = true }: { q: Pick<Q, 'select' | 'choices'>; picked: string[]; onPick: (ids: string[]) => void; fb?: Pick<Feedback, 'choices'> | null; disabled?: boolean; keys?: boolean }) {
  const toggle = (id: string) => onPick(q.select === 1 ? [id] : picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id].slice(-q.select))
  useEffect(() => { if (fb || disabled || !keys) return; const k = (e: KeyboardEvent) => { if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || e.ctrlKey || e.metaKey || e.altKey) return; const c = q.choices[Number(e.key) - 1]; if (c) toggle(c.id) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  return <div role={q.select === 1 ? 'radiogroup' : 'group'} aria-label="Answer choices" className="mt-4 space-y-2.5">{q.choices.map((c, i) => { const on = picked.includes(c.id); const key = fb?.choices.find((x) => x.id === c.id)
    const tone = key ? (key.correct ? 'border-right bg-right-wash' : on ? 'border-wrong bg-wrong-wash' : 'border-rule') : on ? 'border-link bg-wash ring-1 ring-link' : 'border-rule-strong hover:bg-wash'
    return <div key={c.id} className={`rounded-sm border bg-sheet ${tone}`}><button type="button" role={q.select === 1 ? 'radio' : 'checkbox'} aria-checked={on} disabled={!!fb || disabled} onClick={() => toggle(c.id)} className="flex w-full gap-3 px-4 py-3 text-left disabled:cursor-default"><span className="num font-bold text-soft" aria-hidden>{i + 1}</span><span className="flex-1 wrap-anywhere">{c.text}</span>{key && (key.correct || on) && <b className={key.correct ? 'text-right' : 'text-wrong'}>{key.correct ? (on ? 'Right' : 'Correct answer') : 'Your answer'}</b>}</button>
      {key && <div className="space-y-1.5 border-t border-rule px-4 py-3 text-[0.95rem]"><p>{key.why}</p>{key.tempting && <p><b>Why it is tempting:</b> {key.tempting}</p>}{key.when && <p><b>When it would be right:</b> {key.when.replace(/^Right (.)/, (_, c: string) => c.toUpperCase())}</p>}</div>}</div> })}</div>
}
export const Stem = ({ q }: { q: Pick<Q, 'scenario' | 'stem'> }) => <>{q.scenario && <div className="read mb-4 !text-[1.05rem]">{q.scenario}</div>}<p className="text-lg font-semibold leading-snug wrap-anywhere">{q.stem}</p></>
export const Confidence = ({ value, onChange }: { value: number | null; onChange: (v: number) => void }) => <fieldset className="flex flex-wrap items-center gap-2"><legend className="float-left mr-2 font-semibold">How sure are you?</legend>{CONFIDENCE.map((c) => <button key={c.v} type="button" aria-pressed={value === c.v} onClick={() => onChange(c.v)} className={`btn btn-small ${value === c.v ? 'btn-main' : ''}`}>{c.label}</button>)}</fieldset>
export const Explained = ({ fb, id }: { fb: Feedback; id: string }) => <div className="panel mt-5 space-y-3" role="status"><h2>{fb.correct ? 'Right' : 'Not right'}</h2><p>{fb.explanation}</p><div><p className="font-semibold">Clues in the question</p><ul className="list-disc pl-5">{fb.clues.map((c) => <li key={c}>{c}</li>)}</ul></div><p><b>Misconception tested:</b> {fb.misconception}</p><p><b>Learn more:</b> <Link href={fb.lesson.href}>{fb.lesson.title}</Link></p><p className="text-sm text-soft">Sources: {fb.refs.map((r, i) => <span key={r.url}>{i > 0 && '; '}<a href={r.url} target="_blank" rel="noreferrer">{r.title}</a></span>)}</p><ExplainButtons target={{ kind: 'question', id }} /><ReportButton kind="question" id={id} /></div>

export function PracticeRunner({ questions, again }: { questions: Q[]; again: string }) {
  const [i, setI] = useState(0); const [picked, setPicked] = useState<string[]>([]); const [conf, setConf] = useState<number | null>(null); const [fb, setFb] = useState<Feedback | null>(null); const [hint, setHint] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [score, setScore] = useState(0); const t0 = useRef(0); const top = useRef<HTMLDivElement>(null)
  const q = questions[i]; useEffect(() => { t0.current = Date.now() }, [i])
  const next = () => { setI(i + 1); setPicked([]); setConf(null); setFb(null); setHint(false); top.current?.scrollIntoView({ block: 'start' }) }
  const check = async () => { setBusy(true); setErr(''); try { const f = await answerQuestion({ id: q.id, selected: picked, confidence: conf, ms: Math.min(3_600_000, Date.now() - t0.current), hint }); setFb(f); if (f.correct) setScore(score + 1) } catch { setErr('Your answer was not saved. Check your connection and press the button again.') } setBusy(false) }
  if (!q) return <div className="panel max-w-xl space-y-3"><h2>Practice set finished</h2><p>{score} of {questions.length} right. Every answer is saved and counted in your mastery.</p><p className="flex flex-wrap gap-3"><a className="btn btn-main" href={again}>Another set</a><Link className="btn" href="/mistakes">Mistake notebook</Link></p></div>
  return <div ref={top} className="max-w-3xl scroll-mt-6"><p className="mb-4 flex justify-between text-soft"><span>Question {i + 1} of {questions.length}</span><span>Objective {q.objective}. Level {q.difficulty}, {LEVELS[q.difficulty].toLowerCase()}.</span></p><Stem q={q} /><Choices q={q} picked={picked} onPick={setPicked} fb={fb} />
    {!fb ? <div className="mt-5 space-y-4"><Confidence value={conf} onChange={setConf} />{hint && <p className="border-l-4 border-[var(--m4)] pl-4"><b>Hint:</b> {q.hint}</p>}<div className="flex flex-wrap items-center gap-3"><button className="btn btn-main" disabled={busy || picked.length !== q.select} onClick={check}>{busy ? 'Checking' : 'Check answer'}</button>{!hint && <button className="btn" onClick={() => setHint(true)}>Show a hint</button>}<p role="status" className="text-wrong">{err}</p></div></div>
      : <><Explained fb={fb} id={q.id} /><button className="btn btn-main mt-5" autoFocus onClick={next}>{i + 1 < questions.length ? 'Next question' : 'Finish'}</button></>}</div>
}
