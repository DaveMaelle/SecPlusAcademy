import Link from 'next/link'
import { CourseFinder, DeleteConversation, TutorChat } from '@/components/tutor'
import { MODES, type Level, type Mode, type Reply, type Source } from '@/lib/tutor/modes'
import { requireUser, timedExamRunning } from '@/lib/server/session'
import { PageHead } from '@/components/ui'
import { must } from '@/lib/server/supabase'
import { tutorState, type Off } from '@/lib/server/tutor'

export const metadata = { title: 'Tutor' }
const OFF: Record<Off, React.ReactNode> = {
  key: <>The AI tutor is optional and switched off, because no API key is set. Everything else works without it, including both explanation buttons in lessons and question reviews. To use it, set <code>ANTHROPIC_API_KEY</code> as an environment variable of the server and deploy again. DEPLOYMENT.md in the project explains this, the cost and the spending limit.</>,
  price: <>The AI tutor is off, because the price of the chosen model is not known, so the spending limit could not be kept. Set <code>TUTOR_PRICE_INPUT</code> and <code>TUTOR_PRICE_OUTPUT</code> in US dollars per million tokens, or choose another <code>TUTOR_MODEL</code>.</>,
  database: <>The AI tutor needs one database update first: the migration <code>20261227193407_editor_and_tutor.sql</code>.</>,
  owner: <>Only the owner of this app can use the AI tutor, because every answer costs money. Everything else works without it.</>,
}
type Good = Exclude<Reply, { error: string }>
/** Stored answers are Markdown, or JSON for questions and assessments. */
function stored(body: string): Pick<Good, 'text' | 'quiz' | 'marks' | 'sources' | 'cut'> { if (body.startsWith('{')) try { const j = JSON.parse(body) as { quiz?: Good['quiz']; marks?: Good['marks']; sources?: Source[] }; return { quiz: j.quiz, marks: j.marks, sources: j.sources ?? [], cut: false } } catch { /* shown as text */ } return { text: body, sources: [], cut: false } }
export default async function Tutor({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams; const { supabase, timeZone } = await requireUser(); const [s, exam] = await Promise.all([tutorState(), timedExamRunning()]); const on = 'config' in s
  if (exam) return <div className="space-y-6"><PageHead title="Tutor" /><p className="panel">A timed exam is running, so the tutor is closed. <Link href="/exams">Finish the exam</Link> first.</p></div>
  const list = must(await supabase.from('tutor_conversations').select('id,title,context,created_at').order('created_at', { ascending: false }).limit(50)) as { id: string; title: string; context: { mode?: Mode; level?: Level }; created_at: string }[]; const open = c && /^[0-9a-f-]{36}$/.test(c) ? list.find((x) => x.id === c) : undefined
  const msgs = open ? (must(await supabase.from('tutor_messages').select('role,body').eq('conversation_id', open.id).order('created_at').order('id').limit(200)) as { role: 'user' | 'assistant'; body: string }[]).map((m) => (m.role === 'user' ? { role: 'user' as const, text: m.body } : { role: 'assistant' as const, r: stored(m.body) })) : []; const mode = open?.context.mode && !('page' in MODES[open.context.mode]) ? open.context.mode : 'ask'
  return <div className="space-y-6"><PageHead title="Tutor">Two ways to get an explanation: find it in the lessons, or ask an AI that gets the matching sections to read.</PageHead>
    <section className="panel"><h2 className="mb-3">Find it in the lessons</h2><CourseFinder /></section>
    <section className="panel"><h2 className="mb-3">Ask the AI tutor</h2>{on ? <><p className="mb-5 max-w-prose text-soft">Your question, the matching lesson sections and, for revision plans, a short summary of your results are sent to Anthropic&apos;s Claude API. Your name, email address and notes are not. Do not type confidential information, such as details from your work.</p><TutorChat key={open?.id ?? 'new'} start={msgs} conversation={open?.id ?? null} mode={mode} level={open?.context.level ?? null} spent={s.spent} limit={s.config.monthMicros} /></> : <p className="max-w-prose text-soft">{OFF[s.off]}</p>}</section>
    {list.length > 0 && <section><h2 className="mb-3">Earlier conversations</h2><ul className="list">{list.map((x) => <li key={x.id} className="row flex items-center justify-between gap-4 py-3"><div className="min-w-0"><Link className="wrap-anywhere" href={`/tutor?c=${x.id}`}>{x.title}</Link><p className="text-sm text-soft">{x.context.mode && MODES[x.context.mode]?.label}, {new Date(x.created_at).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone })}</p></div><DeleteConversation id={x.id} title={x.title} /></li>)}</ul></section>}</div>
}
