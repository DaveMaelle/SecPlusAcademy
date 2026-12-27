import Link from 'next/link'
import { MistakeNote } from '@/components/mistake-note'
import { ExplainButtons } from '@/components/tutor'
import { Prose } from '@/components/markdown'
import { CONFIDENCE } from '@/lib/modes'
import { misconceptionById, questionById } from '@/lib/server/content'
import { attempts, localDay, type Attempt } from '@/lib/server/progress'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

export const metadata = { title: 'Mistake notebook' }
export default async function Mistakes() {
  const { supabase, timeZone } = await requireUser(); const [at, res] = await Promise.all([attempts(), supabase.from('mistake_resolutions').select('question_id,note,resolved_at').limit(1000)]); const notes = new Map((must(res) as { question_id: string; note: string; resolved_at: string | null }[]).map((r) => [r.question_id, r]))
  const wrong = new Map<string, Attempt[]>(); for (const a of at) if (!a.is_correct && questionById.has(a.question_id)) wrong.set(a.question_id, [...(wrong.get(a.question_id) ?? []), a]); const last = new Map(at.map((a) => [a.question_id, a.is_correct]))
  const groups = new Map<string, { q: string; n: number }[]>(); for (const [id, list] of wrong) { const m = questionById.get(id)!.misconception; groups.set(m, [...(groups.get(m) ?? []), { q: id, n: list.length }]) }
  const sorted = [...groups].map(([m, qs]) => ({ m, qs, total: qs.reduce((s, x) => s + x.n, 0) })).sort((a, b) => b.total - a.total)
  return <div className="max-w-4xl space-y-10"><div><h1>Mistake notebook</h1><p className="mt-2 max-w-prose text-soft">{wrong.size ? `${wrong.size} question${wrong.size === 1 ? '' : 's'} answered wrong at least once, grouped by the misunderstanding behind them. The most frequent comes first.` : 'Every wrong answer from practice and exams will be collected here, grouped by the misunderstanding behind it.'}</p></div>
    {!wrong.size && <Link className="btn btn-main" href="/practice">Start practicing</Link>}{sorted.map(({ m, qs, total }) => { const x = misconceptionById.get(m)!; return <section key={m}><div className="border-b-2 border-ink pb-3"><h2>{x.label}</h2><p>{total} time{total === 1 ? '' : 's'}. {x.remedy}</p><p className="mt-2 flex flex-wrap gap-3"><Link className="btn btn-small btn-main" href={`/practice?mis=${m}&not=${qs[0].q}&n=5`}>Practice related questions</Link><Link className="btn btn-small" href={`/lessons/${x.lesson}`}>Read the explanation</Link></p></div>
      <ul className="divide-y divide-rule">{qs.map(({ q: id }) => { const q = questionById.get(id)!; const list = wrong.get(id)!; const a = list.at(-1)!; const n = notes.get(id); return <li key={id} className="py-4"><details><summary className="cursor-pointer"><span className="font-semibold">{q.stem}</span><span className="block pl-4 text-sm text-soft">Objective {q.objective}. Wrong {list.length} time{list.length === 1 ? '' : 's'}, last on {localDay(a.answered_at, timeZone)}. {n?.resolved_at ? 'Marked as understood.' : last.get(id) ? 'Right the last time you saw it.' : 'Still wrong the last time.'}</span></summary>
        <div className="mt-4 space-y-4 pl-4">{q.scenario && <div className="read !text-base"><Prose>{q.scenario}</Prose></div>}<p><b>You chose:</b> {q.choices.filter((c) => a.selected.includes(c.id)).map((c) => `${c.text}. ${c.why}`).join(' ')}{a.confidence && ` You said: ${CONFIDENCE.find((c) => c.v === a.confidence)!.label.toLowerCase()}.`}</p><p><b>Correct:</b> {q.choices.filter((c) => c.correct).map((c) => c.text).join('; ')}</p><p>{q.explanation}</p><ExplainButtons target={{ kind: 'question', id }} /><MistakeNote id={id} note={n?.note ?? ''} resolved={!!n?.resolved_at} /></div></details></li> })}</ul></section> })}</div>
}
