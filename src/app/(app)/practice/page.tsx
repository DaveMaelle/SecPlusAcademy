import Link from 'next/link'
import { StudyClock } from '@/components/clock'
import { Prose } from '@/components/markdown'
import { PracticeRunner } from '@/components/question'
import { LEVELS } from '@/lib/modes'
import { pickFresh, pickWeak, shuffle } from '@/lib/engine/select'
import { candidates, coverage, misconceptionById, objectiveById, publicQuestion, questionById, questions, topicById } from '@/lib/server/content'
import { history, mastery } from '@/lib/server/progress'

export const metadata = { title: 'Practice questions' }
type SP = { objective?: string; topic?: string; level?: string; pick?: string; n?: string; mis?: string; not?: string }
export default async function Practice({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; const h = await history()
  if (!sp.objective && !sp.topic && !sp.pick && !sp.mis) return <Choose seen={h.size} />
  const n = Math.min(50, Math.max(1, Number(sp.n) || 10)); let pool = candidates.filter((q) => (!sp.objective || sp.objective === 'all' || q.objective === sp.objective) && (!sp.topic || q.topics.some((t) => t === sp.topic || t.startsWith(`${sp.topic}/`))) && (!sp.level || q.difficulty === Number(sp.level)))
  let picked
  if (sp.mis) { // Remediation: other questions on the same misconception first, then the same topics. Never the question that was just missed.
    const src = questionById.get(sp.not ?? ''); pool = candidates.filter((q) => q.id !== sp.not); const same = pool.filter((q) => questionById.get(q.id)!.misconception === sp.mis); const near = pool.filter((q) => !same.includes(q) && src?.topics.some((t) => q.topics.includes(t))); picked = [...pickFresh(same, n, h, Math.random), ...pickFresh(near, n, h, Math.random)].slice(0, n)
  } else if (sp.pick === 'weak') picked = pickWeak(pool, n, h, new Map([...(await mastery())].map(([k, v]) => [k, v.score])), Date.now(), Math.random)
  else picked = shuffle(pickFresh(pool, n, h, Math.random), Math.random)
  const about = sp.mis ? `Fixing: ${misconceptionById.get(sp.mis)?.label ?? ''}` : sp.topic ? topicById.get(sp.topic)?.title : sp.pick === 'weak' ? 'Your weakest topics' : sp.objective === 'all' ? 'All objectives' : `${sp.objective} ${objectiveById.get(sp.objective!)?.title ?? ''}`
  const qs = picked.map((c) => { const p = publicQuestion(questionById.get(c.id)!, Math.random); return { ...p, scenario: p.scenario && <Prose>{p.scenario}</Prose> } }); const query = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][])
  return <div className="space-y-6"><StudyClock activity="practice" /><div><h1>Practice</h1><p className="mt-1 text-soft">{about}</p></div>{qs.length ? <PracticeRunner key={qs.map((q) => q.id).join()} questions={qs} again={`/practice?${query}`} /> : <p className="panel max-w-xl">No questions match this choice yet. <Link href="/practice">Choose something else</Link></p>}</div>
}
function Choose({ seen }: { seen: number }) {
  const os = coverage.objectives.filter((o) => o.questions)
  return <div className="max-w-2xl space-y-6"><div><h1>Practice questions</h1><p className="mt-2 max-w-prose text-soft">You see the answer and a reason for every choice after each question. New questions come first. You have answered {seen} of {questions.length} so far.</p></div>
    <form action="/practice" className="panel space-y-5"><div><label htmlFor="objective">Objective</label><select id="objective" name="objective" className="field mt-1"><option value="all">All written objectives ({questions.length} questions)</option>{os.map((o) => <option key={o.id} value={o.id}>{o.id} {o.title} ({o.questions})</option>)}</select></div>
      <div className="grid gap-5 sm:grid-cols-2"><div><label htmlFor="level">Level</label><select id="level" name="level" className="field mt-1"><option value="">All levels</option>{[1, 2, 3, 4].map((l) => <option key={l} value={l}>{l}, {LEVELS[l].toLowerCase()} ({questions.filter((q) => q.difficulty === l).length})</option>)}</select></div><div><label htmlFor="n">How many</label><select id="n" name="n" defaultValue="10" className="field mt-1">{[5, 10, 20, 30].map((x) => <option key={x}>{x}</option>)}</select></div></div>
      <div className="flex flex-wrap gap-3"><button className="btn btn-main">Start practice</button><Link className="btn" href="/practice?pick=weak&n=10">Practice weak areas</Link></div></form><p className="text-sm text-soft">Keys: 1 to 6 choose an answer.</p></div>
}
