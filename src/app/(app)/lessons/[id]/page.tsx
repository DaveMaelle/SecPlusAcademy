import Link from 'next/link'
import { notFound } from 'next/navigation'
import { StudyClock } from '@/components/clock'
import { Checks, Highlights, LessonRail, ReportButton, type Mark, type NoteRow } from '@/components/lesson-tools'
import { Prose } from '@/components/markdown'
import { Crumbs } from '@/components/nav'
import { ExplainButtons } from '@/components/tutor'
import { coverage, lessonById, lessons, manifest, practicals, referenceById, topicById } from '@/lib/server/content'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

type Props = { params: Promise<{ id: string }> }
export async function generateMetadata({ params }: Props) { return { title: lessonById.get((await params).id)?.title ?? 'Lesson' } }
export default async function LessonPage({ params }: Props) {
  const { supabase } = await requireUser(); const l = lessonById.get((await params).id); if (!l) notFound() // in this order, because a correction may just have arrived
  const [lp, notes, marks, bm, tb] = await Promise.all([supabase.from('lesson_progress').select('sections_read').eq('lesson_id', l.id).maybeSingle(), supabase.from('notes').select('id,anchor,body,updated_at').eq('lesson_id', l.id).order('created_at', { ascending: false }), supabase.from('highlights').select('id,anchor,quote').eq('lesson_id', l.id).order('created_at'),
    supabase.from('bookmarks').select('id').match({ kind: 'lesson', ref: l.id, anchor: '' }).maybeSingle(), supabase.from('teach_backs').select('id,body,checklist,created_at').eq('lesson_id', l.id).order('created_at', { ascending: false }).limit(20)])
  if (lp.error) must(lp); const i = lessons.indexOf(l); const prev = lessons[i - 1]; const next = lessons[i + 1]; const d = manifest.domains.find((x) => x.id[0] === l.objective[0])!; const cov = coverage.objectives.find((o) => o.id === l.objective)!
  const official = new Map<string, string>(); for (const [t, a] of Object.entries(l.topics)) { const x = topicById.get(t)!; if (!official.has(a)) official.set(a, `Official topic ${x.number}, PDF page ${x.pdfPage}: ${x.title}`) }
  const checks = l.checks.map((c) => { const prompt = <Prose inline>{c.prompt}</Prose>; return c.type === 'choice' ? { ...c, prompt } : c.type === 'open' ? { ...c, prompt, answer: <Prose>{c.answer}</Prose> } : { ...c, prompt, model: <Prose>{c.model}</Prose> } })
  return <><StudyClock activity="lesson" refId={l.id} /><Crumbs trail={[['Curriculum', '/curriculum'], [`${d.id} ${d.title}`, '/curriculum'], [l.objective, `/curriculum/${l.objective}`], [l.title]]} />
    <div className="grid gap-10 min-[88rem]:grid-cols-[minmax(0,48rem)_17rem] min-[88rem]:justify-between"><article className="min-w-0"><h1 className="text-[2rem]">{l.title}</h1><p className="mt-2 text-soft">Objective {l.objective}. About {l.minutes} minutes.</p>
        <section className="mt-5 border-y border-rule py-4"><h2 className="text-base">After this lesson you can</h2><ul className="mt-1 list-disc pl-5">{l.goals.map((g) => <li key={g}>{g}</li>)}</ul></section>
        <div className="read mt-6"><Prose official={official} below={(anchor) => <div className="chrome !mt-2 min-[88rem]:hidden"><ExplainButtons quiet target={{ kind: 'section', lesson: l.id, anchor }} /></div>}>{l.body}</Prose></div><Highlights lesson={l.id} initial={must(marks) as Mark[]} />
        <section className="mt-12" aria-labelledby="checks"><h2 id="checks" className="border-t-2 border-ink pt-5 text-2xl">Check your understanding</h2><p className="mt-2 max-w-prose text-soft">These are for practice and do not change your mastery. Only questions, exams, labs and PBQs do that.</p><Checks lesson={l.id} checks={checks} past={must(tb) as never} /></section>
        <section className="mt-12"><h2>Practice this objective</h2><p className="mt-3 flex flex-wrap gap-3"><Link className="btn btn-main" href={`/practice?objective=${l.objective}`}>{cov.questions} practice questions</Link><Link className="btn" href={`/flashcards?objective=${l.objective}`}>{cov.flashcards} flashcards</Link>{practicals.filter((p) => p.lessons.includes(l.id)).map((p) => <Link key={p.id} className="btn" href={`/labs/${p.id}`}>{p.kind === 'lab' ? 'Lab' : 'PBQ'}: {p.title}</Link>)}</p></section>
        {l.related.length > 0 && <section className="mt-12"><h2>Related lessons</h2><ul className="mt-2 space-y-1">{l.related.map((r) => lessonById.get(r)).filter((r) => !!r).map((r) => <li key={r.id}><Link href={`/lessons/${r.id}`}>{r.title}</Link> <span className="text-soft">{r.objective}</span></li>)}</ul></section>}
        <section className="mt-12"><h2>Sources</h2><ul className="mt-2 space-y-2">{l.references.map((r) => referenceById.get(r)!).map((r) => <li key={r.id}><a href={r.url} target="_blank" rel="noreferrer">{r.title}</a><span className="text-soft">. {r.publisher}{r.published && `, ${r.published}`}. {r.verification === 'verified' ? `Checked ${r.verified_on}.` : 'Not verified yet.'}</span></li>)}</ul><div className="mt-4"><ReportButton kind="lesson" id={l.id} /></div></section>
        <nav aria-label="Lessons" className="mt-10 grid gap-4 border-t border-rule pt-5 sm:grid-cols-2">{prev ? <Link href={`/lessons/${prev.id}`}><span className="block text-sm text-soft">Previous</span>{prev.title}</Link> : <span />}{next && <Link href={`/lessons/${next.id}`} className="sm:text-right"><span className="block text-sm text-soft">Next</span>{next.title}</Link>}</nav></article>
      <LessonRail lesson={l.id} title={l.title} sections={l.sections} read={(lp.data?.sections_read as string[]) ?? []} notes={must(notes) as NoteRow[]} marked={!!bm.data} /></div></>
}
