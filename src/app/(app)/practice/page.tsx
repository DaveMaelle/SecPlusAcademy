import Link from 'next/link'
import { StudyClock } from '@/components/clock'
import { Prose } from '@/components/markdown'
import { PracticeRunner } from '@/components/question'
import { Bar, PageHead } from '@/components/ui'
import { LEVELS } from '@/lib/modes'
import { pickFresh, pickWeak, shuffle } from '@/lib/engine/select'
import { candidates, coverage, manifest, misconceptionById, objectiveById, publicQuestion, questionById, questions, topicById } from '@/lib/server/content'
import { history, mastery } from '@/lib/server/progress'

export const metadata = { title: 'Practice questions' }
type SP = { objective?: string; topic?: string; level?: string; pick?: string; n?: string; mis?: string; not?: string }
export default async function Practice({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; const h = await history()
  if (!sp.objective && !sp.topic && !sp.pick && !sp.mis) return <Choose seen={h} />
  const n = Math.min(50, Math.max(1, Number(sp.n) || 10)); let pool = candidates.filter((q) => (!sp.objective || sp.objective === 'all' || q.objective === sp.objective || q.objective[0] === sp.objective) && (!sp.topic || q.topics.some((t) => t === sp.topic || t.startsWith(`${sp.topic}/`))) && (!sp.level || q.difficulty === Number(sp.level)))
  let picked
  if (sp.mis) { // Remediation: other questions on the same misconception first, then the same topics. Never the question that was just missed.
    const src = questionById.get(sp.not ?? ''); pool = candidates.filter((q) => q.id !== sp.not); const same = pool.filter((q) => questionById.get(q.id)!.misconception === sp.mis); const near = pool.filter((q) => !same.includes(q) && src?.topics.some((t) => q.topics.includes(t))); picked = [...pickFresh(same, n, h, Math.random), ...pickFresh(near, n, h, Math.random)].slice(0, n)
  } else if (sp.pick === 'weak') picked = pickWeak(pool, n, h, new Map([...(await mastery())].map(([k, v]) => [k, v.score])), Date.now(), Math.random)
  else picked = shuffle(pickFresh(pool, n, h, Math.random), Math.random)
  const about = sp.mis ? `Fixing: ${misconceptionById.get(sp.mis)?.label ?? ''}` : sp.topic ? topicById.get(sp.topic)?.title : sp.pick === 'weak' ? 'Your weakest topics' : sp.objective === 'all' ? 'All objectives' : /^[1-5]$/.test(sp.objective ?? '') ? `Domain ${manifest.domains.find((d) => d.id[0] === sp.objective)!.id} ${manifest.domains.find((d) => d.id[0] === sp.objective)!.title}` : `${sp.objective} ${objectiveById.get(sp.objective!)?.title ?? ''}`
  const qs = picked.map((c) => { const p = publicQuestion(questionById.get(c.id)!, Math.random); return { ...p, scenario: p.scenario && <Prose>{p.scenario}</Prose> } }); const query = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][])
  return <div className="space-y-6"><StudyClock activity="practice" /><PageHead title="Practice">{about}</PageHead>{qs.length ? <PracticeRunner key={qs.map((q) => q.id).join()} questions={qs} again={`/practice?${query}`} /> : <p className="panel max-w-xl">No questions match this choice yet. <Link href="/practice">Choose something else</Link></p>}</div>
}
function Choose({ seen }: { seen: Map<string, unknown> }) {
  const os = coverage.objectives.filter((o) => o.questions); const part = (d: string) => { const all = questions.filter((q) => q.objective[0] === d); return { all: all.length, seen: all.filter((q) => seen.has(q.id)).length } }
  return <div className="space-y-7"><PageHead title="Practice questions" actions={<Link className="btn" href="/practice?pick=weak&n=10">Practice weak areas</Link>}>You see the answer and a reason for every choice after each question. New questions come first.</PageHead>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"><form action="/practice" className="panel space-y-6"><h2>Choose a set</h2><div><label htmlFor="objective">Objective</label><select id="objective" name="objective" className="field mt-1.5"><option value="all">All written objectives ({questions.length.toLocaleString('en-US')} questions)</option>{os.map((o) => <option key={o.id} value={o.id}>{o.id} {o.title} ({o.questions})</option>)}</select></div>
        <fieldset><legend className="mb-1.5 font-semibold">Level</legend><div className="flex flex-wrap gap-2">{[0, 1, 2, 3, 4].map((l) => <label key={l} className="chip"><input type="radio" name="level" value={l || ''} defaultChecked={!l} className="sr-only" />{l ? `${l}, ${LEVELS[l].toLowerCase()}` : 'All levels'} <span className="num font-normal text-soft">{(l ? questions.filter((q) => q.difficulty === l) : questions).length.toLocaleString('en-US')}</span></label>)}</div></fieldset>
        <fieldset><legend className="mb-1.5 font-semibold">How many</legend><div className="flex flex-wrap gap-2">{[5, 10, 20, 30].map((x) => <label key={x} className="chip num"><input type="radio" name="n" value={x} defaultChecked={x === 10} className="sr-only" />{x}</label>)}</div></fieldset><button className="btn btn-main">Start practice</button><p className="text-sm text-soft pointer-coarse:hidden">In a set, the keys 1 to 6 choose an answer.</p></form>
      <section className="panel"><h2>A whole domain</h2><p className="num mt-1 text-soft">You have answered {seen.size.toLocaleString('en-US')} of {questions.length.toLocaleString('en-US')} questions.</p><ul className="mt-3 space-y-1">{manifest.domains.map((d) => { const p = part(d.id[0]); return <li key={d.id}><Link href={`/practice?objective=${d.id[0]}&n=10`} className="-mx-2 block rounded-sm px-2 py-2.5 text-ink no-underline transition-colors hover:bg-raise hover:no-underline"><span className="mb-1.5 flex items-baseline justify-between gap-4"><span className="font-semibold">{d.id} {d.title}</span><span className="num shrink-0 text-sm text-soft">{p.seen} of {p.all}</span></span><Bar value={p.seen / p.all} thin /></Link></li> })}</ul><p className="mt-2 text-sm text-soft">Starts 10 questions from the domain.</p></section></div></div>
}
