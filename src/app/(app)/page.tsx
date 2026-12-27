import Link from 'next/link'
import { PatchPanel, mins, pct } from '@/components/panel'
import { lessonById, lessons, topicById } from '@/lib/server/content'
import { currentPlan } from '@/lib/server/plan'
import { attempts, cardsDue, lessonProgress, localDay, mastery, streak, studySessions } from '@/lib/server/progress'
import { currentReadiness } from '@/lib/server/readiness'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

export default async function Dashboard() {
  const u = await requireUser(); const [m, at, lp, due, ss, ready, sp, open] = await Promise.all([mastery(), attempts(), lessonProgress(), cardsDue(), studySessions(), currentReadiness(), currentPlan(), u.supabase.from('exam_attempts').select('id,title,expires_at').eq('status', 'in_progress').order('started_at', { ascending: false }).limit(1)])
  const today = localDay(Date.now(), u.timeZone); const days = new Set(ss.filter((s) => s.seconds >= 60).map((s) => localDay(s.started_at, u.timeZone))); const todaySec = ss.filter((s) => localDay(s.started_at, u.timeZone) === today).reduce((a, s) => a + s.seconds, 0)
  const done = new Set(lp.filter((l) => l.finished_at).map((l) => l.lesson_id)); const current = lp.find((l) => !l.finished_at && lessonById.has(l.lesson_id)); const next = current ? lessonById.get(current.lesson_id)! : lessons.find((l) => !done.has(l.id))
  const weak = [...m].filter(([k, v]) => topicById.has(k) && v.attempts >= 2 && (v.score < 0.65 || v.state === 'revision required')).sort((a, b) => a[1].score - b[1].score).slice(0, 5); const exam = (must(open) as { id: string; title: string; expires_at: string | null }[]).find((e) => !e.expires_at || Date.parse(e.expires_at) > Date.now())
  const right = at.filter((a) => a.is_correct).length
  // What to do now, in the order that protects learning: unfinished exam, overdue recall, weak topics, new material.
  const plan: [string, string, string][] = []
  if (exam) plan.push([`/exams/${exam.id}`, `Resume your ${exam.title.toLowerCase()}`, 'The clock is still running.'])
  if (due.due) plan.push(['/flashcards', `Review ${due.due} due card${due.due === 1 ? '' : 's'}`, 'They were scheduled for today or earlier.'])
  if (weak.length) plan.push(['/practice?pick=weak&n=10', 'Practice your weakest topics', `Starting with "${topicById.get(weak[0][0])!.title}" from objective ${topicById.get(weak[0][0])!.objective}.`])
  if (next) plan.push([`/lessons/${next.id}${current?.last_anchor ? `#${current.last_anchor}` : ''}`, current ? `Continue: ${next.title}` : `Next lesson: ${next.title}`, `Objective ${next.objective}. About ${next.minutes} minutes.`])
  if (!plan.length) plan.push(['/exams', 'Take a fresh-question exam', 'You have finished every lesson that is written so far.'])
  return <div className="space-y-8"><h1>{u.name ? `Welcome back, ${u.name}` : 'Dashboard'}</h1>
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section aria-labelledby="now"><h2 id="now" className="mb-3">Do this next</h2><ol className="divide-y divide-rule border-y border-rule">{plan.map(([href, t, why], i) => <li key={href}><Link href={href} className="block py-3.5 no-underline hover:bg-wash"><span className={`block font-bold text-link ${i ? '' : 'text-xl leading-snug'}`}>{t}</span><span className="text-soft">{why}</span></Link></li>)}</ol></section>
      <dl className="grid content-start gap-x-6 gap-y-4 sm:grid-cols-2 xl:pt-10">{([['Studied today', `${mins(todaySec)} of ${u.prefs.daily_minutes} min`], ['Study streak', `${streak(days, today)} day${streak(days, today) === 1 ? '' : 's'}`], ['Questions answered', at.length ? `${at.length}, ${pct(right / at.length)} right` : 'None yet'], ['Lessons finished', `${done.size} of ${lessons.length}`]] as const).map(([k, v]) => <div key={k} className="border-t border-rule-strong pt-2"><dt className="text-sm text-soft">{k}</dt><dd className="num text-lg font-bold">{v}</dd></div>)}</dl></div>
    <section aria-labelledby="sessions"><h2 id="sessions" className="mb-2">Study sessions</h2>{sp && !sp.past ? <><ul className="divide-y divide-rule border-y border-rule">{sp.plan.days.filter((d) => d.minutes).slice(0, 3).map((d) => <li key={d.date} className="grid gap-x-6 py-2.5 sm:grid-cols-[11rem_1fr]"><span className="font-semibold">{d.date === today ? 'Today' : new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })}<span className="num font-normal text-soft">, {d.minutes} min</span></span><span>{d.items.map((i) => i.title).join('; ')}</span></li>)}</ul><p className="mt-2 text-soft">{sp.daysLeft} day{sp.daysLeft === 1 ? '' : 's'} until your exam. <Link href="/plan">Open the study plan</Link></p></> : <p className="max-w-prose text-soft">Enter your exam date and study days, and the app spreads everything over the time that you have. <Link href="/plan">{sp?.past ? 'Choose a new exam date' : 'Make a study plan'}</Link></p>}</section>
    <PatchPanel mastery={m} />
    {weak.length > 0 && <section><h2 className="mb-2">Weakest topics</h2><ul className="divide-y divide-rule">{weak.map(([id, v]) => { const t = topicById.get(id)!; return <li key={id} className="flex flex-wrap items-baseline justify-between gap-3 py-2"><span><b>{t.title}</b> <span className="text-soft">{t.objective}, {v.state}</span></span><Link href={`/practice?topic=${encodeURIComponent(id)}`}>Practice this topic</Link></li> })}</ul></section>}
    <section><h2 className="mb-1">Exam readiness: {ready.category.toLowerCase()}</h2><p className="max-w-prose text-soft">{ready.indicators.filter((i) => i.status === 'met').length} of {ready.indicators.length} study targets reached. <Link href="/readiness">See the reasons, and what comes next</Link></p></section></div>
}
