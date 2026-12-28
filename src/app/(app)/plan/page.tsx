import Link from 'next/link'
import { deletePlan, savePlan } from '@/app/actions/plan'
import { ActionForm, Field } from '@/components/forms'
import { PageHead } from '@/components/ui'
import { addDays, PACE, weekday, type Plan, type PlanDay, type PlanSettings } from '@/lib/engine/plan'
import { manifest, objectives } from '@/lib/server/content'
import { currentPlan, lastDays, planInput } from '@/lib/server/plan'
import { requireUser } from '@/lib/server/session'

export const metadata = { title: 'Study plan' }
const WEEK = [1, 2, 3, 4, 5, 6, 0]; const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const show = (d: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' })
const hours = (m: number) => `${Math.round(m / 60)} hour${Math.round(m / 60) === 1 ? '' : 's'}`

export default async function StudyPlan() {
  const { prefs } = await requireUser(); const c = await currentPlan(); const x = await planInput()
  if (!c) return <div className="space-y-7"><Head /><Form min={addDays(x.today, 1)} minutes={prefs.daily_minutes} /></div>
  const { plan, settings: s, saved, today } = c; const recent = await lastDays(saved, today)
  if (c.past) return <div className="space-y-7"><Head /><p className="panel">Your exam date, {show(s.examDate, { dateStyle: 'long' })}, {s.examDate === today ? 'is today. Good luck!' : 'has passed.'} Choose a new date if you want to go on studying with a plan.</p><Form min={addDays(today, 1)} minutes={s.minutes} saved={saved.settings} /></div>
  const now = plan.days.find((d) => d.date === today); const later = plan.days.filter((d) => d.date !== today); const weeks = Object.entries(Object.groupBy(later, (d) => addDays(d.date, -((weekday(d.date) + 6) % 7)))) as [string, PlanDay[]][]
  return <div className="space-y-9"><Head actions={<a className="btn" href="/api/plan" download>Export to my calendar (ICS)</a>} />
    <section aria-label="Overview" className="space-y-4"><dl className="panel grid gap-x-8 gap-y-5 sm:grid-cols-3">{([['Exam', `${show(s.examDate, { month: 'long', day: 'numeric', year: 'numeric' })}, in ${c.daysLeft} day${c.daysLeft === 1 ? '' : 's'}`], ['Planned study', `${hours(plan.planned)} on ${plan.days.filter((d) => d.minutes).length} days`], ['All lessons read by', plan.lessonsDone ? show(plan.lessonsDone, { month: 'long', day: 'numeric' }) : 'Not before the exam']] as const).map(([k, v]) => <div key={k}><dt className="text-soft">{k}</dt><dd className="num mt-0.5 text-xl font-bold leading-snug">{v}</dd></div>)}</dl>
      {!plan.fits && <Short plan={plan} enough={c.enough} s={s} />}{plan.notes.map((n) => <p key={n} className="max-w-prose text-soft">{n}</p>)}
      <p className="text-sm text-soft">After changes, export and import the calendar again. Days that already exist are updated, if your calendar supports that.</p></section>
    <section><h2 className="mb-2">Today</h2>{now ? <Day d={now} big /> : <p className="text-soft">No study day. {later[0] ? `The next one is ${show(later[0].date, { weekday: 'long', month: 'long', day: 'numeric' })}.` : ''}</p>}</section>
    <section><h2 className="mb-2">Coming up</h2><div className="space-y-4">{weeks.map(([w, ds], i) => <details key={w} open={i < 2} className="fold panel !py-4"><summary className="font-bold">Week of {show(w, { month: 'long', day: 'numeric' })} <span className="font-normal text-soft">({ds.reduce((a, d) => a + d.minutes, 0)} minutes)</span></summary><div className="mt-2 divide-y divide-rule">{ds.map((d) => <Day key={d.date} d={d} />)}</div></details>)}</div></section>
    {recent.length > 0 && <section><h2 className="mb-1">Planned and done</h2><p className="mb-2 max-w-prose text-soft">What you miss is not lost: the plan is calculated from your progress every time you open it, so open lessons move into the days that remain.</p><div className="table-card max-w-xl"><table className="grid-table"><thead><tr><th scope="col">Day</th><th scope="col">Planned</th><th scope="col">Studied</th></tr></thead><tbody>{recent.map((d) => <tr key={d.date}><td>{show(d.date)}</td><td className="num">{d.planned ? `${d.planned} min` : 'Free'}</td><td className="num">{d.done} min</td></tr>)}</tbody></table></div></section>}
    <section><h2 className="mb-3">Change the plan</h2><Form min={addDays(today, 1)} minutes={s.minutes} saved={saved.settings} /><form action={deletePlan} className="mt-6"><button className="btn btn-danger">Delete this plan</button></form></section></div>
}
const Head = ({ actions }: { actions?: React.ReactNode }) => <PageHead title="Study plan" actions={actions}>Lessons, practice, labs and exams, spread over the days that you have. The basics come first, and then Domains 2 and 4, because together they make up half of the exam. All 28 objectives get a place.</PageHead>
function Short({ plan, enough, s }: { plan: Plan; enough: { minutes: number | null; examDate: string | null } | null; s: PlanSettings }) {
  const by = Object.entries(Object.groupBy(plan.left, (l) => l.objective)); const open = plan.left.reduce((a, l) => a + l.minutes, 0)
  return <div className="panel space-y-2 !border-amber !bg-amber-wash"><p className="font-bold">The time is not enough for everything.</p><p className="max-w-prose">{plan.left.length ? <>{plan.left.length} lesson{plan.left.length === 1 ? '' : 's'} (about {hours(open)}) {plan.left.length === 1 ? 'does' : 'do'} not fit before the exam: {by.map(([o, l]) => `${o} (${l!.length})`).join(', ')}.</> : 'The lessons fit, but not all of the practice that belongs to them.'} The last days stay reserved for exams and repetition.</p>
    <p className="max-w-prose">{enough?.minutes || enough?.examDate ? <>This would be enough: {[enough.minutes && `${enough.minutes} minutes a day in place of ${s.minutes}`, enough.examDate && `an exam date from ${show(enough.examDate, { month: 'long', day: 'numeric', year: 'numeric' })}`].filter(Boolean).join(', or ')}. More weekdays or a brisker pace help too.</> : 'Choose more weekdays, more minutes and a later date together.'}</p></div>
}
function Day({ d, big }: { d: PlanDay; big?: boolean }) {
  return <div className={`grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[8rem_1fr] ${big ? 'panel' : ''}`}><p className="font-semibold">{show(d.date)}<span className="num block text-sm font-normal text-soft">{d.minutes ? `${d.minutes} min` : 'Free'}</span></p>
    <ul className="space-y-1">{d.items.map((i, n) => <li key={n} className="grid grid-cols-[1fr_auto] items-baseline gap-x-4">{i.minutes ? <Link href={i.href}>{i.title}</Link> : <span>{i.title}</span>}{i.minutes > 0 && <span className="num text-sm text-soft">{i.minutes} min</span>}</li>)}</ul></div>
}
function Form({ min, minutes, saved }: { min: string; minutes: number; saved?: PlanSettings }) {
  const days = saved?.days ?? [1, 2, 3, 4, 5]
  return <ActionForm action={savePlan} submit={saved ? 'Save and recalculate' : 'Make my plan'} className="panel space-y-6"><div className="grid gap-5 sm:grid-cols-3"><Field label="Exam date" name="examDate" type="date" min={min} defaultValue={saved && saved.examDate >= min ? saved.examDate : undefined} required /><Field label="Minutes on a study day" name="minutes" type="number" min={20} max={480} step={5} defaultValue={Math.max(20, minutes)} required /><Field label="Usual start time" name="start" type="time" defaultValue={saved?.start ?? '18:30'} hint="For the calendar export." required /></div>
    <fieldset><legend className="font-semibold">Study days</legend><div className="mt-2 flex flex-wrap gap-2">{WEEK.map((w) => <label key={w} className="chip"><input type="checkbox" name="days" value={w} defaultChecked={days.includes(w)} className="size-4" />{NAMES[w]}</label>)}</div></fieldset>
    <fieldset><legend className="font-semibold">Pace</legend><div className="mt-2 space-y-2">{(Object.keys(PACE) as (keyof typeof PACE)[]).map((p) => <label key={p} className="flex gap-2.5 font-normal"><input type="radio" name="pace" value={p} defaultChecked={(saved?.pace ?? 'steady') === p} className="mt-1 size-4" /><span><b>{PACE[p].label}.</b> <span className="text-soft">{PACE[p].text}</span></span></label>)}</div></fieldset>
    <div><label htmlFor="off">Days without study</label><textarea id="off" name="off" className="field mt-1" rows={2} aria-describedby="off-h" defaultValue={saved ? ranges(saved.off) : ''} /><p id="off-h" className="mt-1 text-sm text-soft">Vacation or shifts, for example 2027-01-04, or 2027-01-10 to 2027-01-14. One per line.</p></div>
    <details><summary className="cursor-pointer font-semibold">Topics to put first {saved?.focus.length ? `(${saved.focus.length} chosen)` : '(optional)'}</summary><div className="mt-3 grid gap-x-8 gap-y-4 md:grid-cols-2">{manifest.domains.map((d) => <fieldset key={d.id}><legend className="font-semibold">{d.id} {d.title}</legend><div className="mt-1 space-y-1">{objectives.filter((o) => o.id[0] === d.id[0]).map((o) => <label key={o.id} className="flex gap-2.5 font-normal"><input type="checkbox" name="focus" value={o.id} defaultChecked={saved?.focus.includes(o.id)} className="mt-1 size-4 shrink-0" />{o.id} {o.title}</label>)}</div></fieldset>)}</div></details></ActionForm>
}
function ranges(off: string[]) { const out: string[] = []; for (let i = 0; i < off.length; i++) { const a = off[i]; let b = a; while (off[i + 1] === addDays(b, 1)) b = off[++i]; out.push(a === b ? a : `${a} to ${b}`) } return out.join('\n') }
