import 'server-only'
import { z } from 'zod'
import { clean, marksSchema, message, quizSchema, readMarks, readQuiz, system, tokens, type Section, type Turn } from '@/lib/tutor/prompt'
import { LEVELS, MODES, type Level, type Mode, type Ref, type Reply, type Source } from '@/lib/tutor/modes'
import { callClaude, cost, tutorConfig, type Config } from './claude'
import { lessonById, misconceptionById, misconceptions, objectiveById, practicalById, questionById, topicById } from './content'
import { correctionsAvailable } from './corrections'
import { findParts, linkedParts, partAt, plain, type Part } from './docs'
import { attempts, mastery } from './progress'
import { isOwner, requireUser, timedExamRunning } from './session'
import { all, must } from './supabase'

export type Off = 'key' | 'price' | 'database' | 'owner'
/** Why the tutor is off, or its settings. Nothing else in the app depends on it. */
export async function tutorState(): Promise<{ off: Off } | { config: Config; spent: number }> {
  const c = tutorConfig(); if (!(await isOwner())) return { off: 'owner' }; if ('missing' in c) return { off: c.missing }; if (!correctionsAvailable()) return { off: 'database' } // both come with the same database update
  const { supabase } = await requireUser(); const now = new Date(); const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
  const rows = await all<{ cost_micros: number }>((a, b) => supabase.from('tutor_usage').select('cost_micros').gte('at', from).order('at').order('id').range(a, b)); return { config: c, spent: rows.reduce((s, r) => s + r.cost_micros, 0) }
}
export const Input = z.object({
  mode: z.enum(Object.keys(MODES) as [Mode, ...Mode[]]), level: z.enum(Object.keys(LEVELS) as [Level, ...Level[]]), text: z.string().trim().max(6000), conversation: z.uuid().nullable(),
  ref: z.discriminatedUnion('kind', [z.object({ kind: z.literal('section'), lesson: z.string().max(120), anchor: z.string().max(200) }), z.object({ kind: z.literal('question'), id: z.string().max(120) }), z.object({ kind: z.literal('practical'), id: z.string().max(120) }), z.object({ kind: z.literal('teach'), lesson: z.string().max(120), prompt: z.string().max(120) })]).nullable(),
})
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)} …` : s); const pct = (n: number) => `${Math.round(n * 100)}%`
const section = (p: Part): Section => ({ title: `${p.lesson.title}: ${p.title}`, href: `/lessons/${p.lesson.id}#${p.anchor}`, objective: p.lesson.objective, text: cut(p.text.replace(/^::+.*$/gm, '').replace(/\n{3,}/g, '\n\n').trim(), 5000) })

/** The course text and the record of the learner that belong to a request. Only this leaves the app, together with what the learner typed. */
async function gather(mode: Mode, ref: Ref | null, text: string, history: Turn[]): Promise<{ parts: Part[]; item: string; progress: string; refuse?: string }> {
  let ps: Part[] = []; let item = ''; let progress = ''
  if (ref?.kind === 'section') { const p = partAt(`${ref.lesson}#${ref.anchor}`); if (p) ps = [p, ...linkedParts(p, 2)] }
  if (ref?.kind === 'question') {
    const q = questionById.get(ref.id); if (!q) return { parts: [], item, progress, refuse: 'This question does not exist any more.' }; const last = (await attempts()).filter((a) => a.question_id === q.id).at(-1); if (!last) return { parts: [], item, progress, refuse: 'Answer the question first.' }
    const p = partAt(q.lesson); ps = p ? [p] : []; item = `Question: ${q.scenario ? `${q.scenario}\n` : ''}${q.stem}\n${q.choices.map((c) => `- ${c.text} (${c.correct ? 'correct' : 'wrong'}${last.selected.includes(c.id) ? ', chosen by the learner' : ''}): ${c.why}`).join('\n')}\nChecked explanation: ${q.explanation}\nMisconception that it tests: ${misconceptionById.get(q.misconception)?.label}`
  }
  if (ref?.kind === 'practical') {
    const p = practicalById.get(ref.id); if (!p) return { parts: [], item, progress, refuse: 'This exercise does not exist any more.' }; const { supabase } = await requireUser(); const open = must(await supabase.from('practical_attempts').select('mode').match({ practical_id: p.id, status: 'in_progress' })) as { mode: string }[]
    if (open.some((a) => a.mode === 'assessment')) return { parts: [], item, progress, refuse: 'You are taking this exercise as an assessment, so the tutor does not help with it.' }
    ps = p.lessons.flatMap((l) => findParts(`${p.title} ${p.goals.join(' ')} ${text}`, 1, l)).slice(0, 3); item = cut(`Exercise: ${p.title}\n${p.scenario}\n${p.evidence.map((e) => `${e.title}:\n${e.type === 'table' ? [e.columns, ...e.rows].map((r) => r.join(' | ')).join('\n') : e.body}`).join('\n\n')}\n\nTasks:\n${p.tasks.map((t) => `- ${t.title}: ${t.instructions}\n  Method: ${t.guided}`).join('\n')}`, 14_000) // without the solution and the key, so they cannot slip out
  }
  if (ref?.kind === 'teach') { const l = lessonById.get(ref.lesson); const c = l?.checks.find((x) => x.type === 'teach' && x.id === ref.prompt); if (!l || c?.type !== 'teach') return { parts: [], item, progress, refuse: 'This exercise does not exist any more.' }; ps = findParts(`${c.prompt} ${plain(c.model)}`, 3, l.id); item = `Task: ${c.prompt}\nModel answer from the course: ${c.model}\nPoints to cover:\n${c.checklist.map((x) => `- ${x}`).join('\n')}` }
  if (mode === 'revise' || mode === 'before') {
    const m = await mastery(); const seen = [...objectiveById.values()].flatMap((o) => { const x = m.get(o.id); return x && x.state !== 'not started' && x.state !== 'introduced' ? [{ o, score: x.score, state: x.state }] : [] }).sort((a, b) => a.score - b.score)
    const wrong = new Map<string, number>(); for (const a of (await attempts()).slice(-300)) if (!a.is_correct) { const k = questionById.get(a.question_id)?.misconception; if (k) wrong.set(k, (wrong.get(k) ?? 0) + 1) }
    const top = [...wrong].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => ({ m: misconceptionById.get(k)!, n })).filter((x) => x.m); progress = `${seen.length ? `Measured results, weakest first:\n${seen.slice(0, 10).map((x) => `- ${x.o.id} ${x.o.title}: ${pct(x.score)}, ${x.state}`).join('\n')}` : 'No measured results yet.'}\n${top.length ? `Most frequent misunderstandings:\n${top.map((x) => `- ${x.m.label} (${x.n} times)`).join('\n')}` : ''}`
    if (mode === 'revise') { ps = top.slice(0, 3).flatMap((x) => partAt(x.m.lesson) ?? []); const weak = [...topicById.values()].filter((t) => m.get(t.id)?.state === 'revision required' || m.get(t.id)?.state === 'learning').slice(0, 2); ps.push(...weak.flatMap((t) => findParts(t.title, 1))) }
  }
  const words = [text, ...history.filter((t) => t.role === 'user').slice(-2).map((t) => t.content)].join(' '); const open = ref && 'lesson' in ref ? ref.lesson : undefined; const want = ps.length ? Math.max(0, 4 - ps.length) : 4; if (words.trim() && want) ps.push(...findParts(words, want, open)); return { parts: [...new Map(ps.map((p) => [`${p.lesson.id}#${p.anchor}`, p])).values()].slice(0, 5), item, progress }
}
const LIMIT = { minute: 'That was quick. Wait a minute before the next request.', day: 'The limit of requests for 24 hours is reached. Everything else in the app keeps working.', month: 'The spending limit for this month is reached. Everything else in the app keeps working.' }
export async function ask(raw: unknown, get: typeof fetch = fetch): Promise<Reply> {
  const p = Input.safeParse(raw); if (!p.success) return { error: 'This request is not readable. Shorten the text and try again.', reason: 'failed' }; const { mode, level, text, ref } = p.data; const { supabase } = await requireUser(); const s = await tutorState(); if ('off' in s) return { error: 'The AI tutor is off.', reason: 'off' }
  if (await timedExamRunning()) return { error: 'A timed exam is running, so the tutor is closed. Finish the exam first.', reason: 'exam' }
  if (!text && !ref && mode !== 'revise') return { error: `Type something first: ${MODES[mode].text.toLowerCase()}`, reason: 'failed' }; if (mode === 'teach' && text.length < 60) return { error: 'Write a little more, so that there is something to check.', reason: 'failed' }
  let conversation = p.data.conversation; let history: Turn[] = []
  if (conversation) { const rows = must(await supabase.from('tutor_messages').select('role,body').eq('conversation_id', conversation).order('created_at', { ascending: false }).order('id').limit(10)) as { role: Turn['role']; body: string }[]; history = rows.reverse().map((r) => ({ role: r.role, content: cut(r.body.startsWith('{') ? '(A structured answer was shown.)' : r.body, 3000) })); while (history[0]?.role === 'assistant') history.shift() }
  const g = await gather(mode, ref, text, history); if (g.refuse) return { error: g.refuse, reason: 'failed' }; const sections = g.parts.map(section); const sources: Source[] = sections.map((x, i) => ({ n: i + 1, title: x.title, href: x.href }))
  const objective = g.parts[0]?.lesson.objective ?? '1.1'; const near = misconceptions.filter((m) => g.parts.some((x) => m.lesson.startsWith(`${x.lesson.id}#`))); const pool = (near.length >= 3 ? near : misconceptions.filter((m) => m.lesson.startsWith(objective))).slice(0, 40).map((m) => m.id)
  const item = mode === 'quiz' ? `Misconceptions to choose from:\n${pool.map((k) => `- ${k}: ${misconceptionById.get(k)!.label}`).join('\n')}` : g.item; const schema = mode === 'quiz' ? quizSchema(pool) : mode === 'teach' ? marksSchema : undefined; const maxTokens = schema ? 8000 : 4000
  const sys = system(mode, level); const content = message({ sections, progress: g.progress, item, learner: text || MODES[mode].label }); const { config } = s; const messages = [...history, { role: 'user' as const, content }]; const most = cost(config.price, tokens(sys + messages.map((m) => m.content).join('')) + (schema ? tokens(JSON.stringify(schema)) : 0), maxTokens)
  const booked = must(await supabase.rpc('tutor_reserve', { p_feature: mode, p_model: config.model, p_cost_micros: most, p_per_minute: config.perMinute, p_per_day: config.perDay, p_month_micros: config.monthMicros })) as { id?: string; refused?: keyof typeof LIMIT; spent: number }; if (!booked.id) return { error: LIMIT[booked.refused!], reason: 'limit' }
  const r = await callClaude(config, { system: sys, messages, maxTokens, schema }, get); const settle = async (input: number, output: number) => { const c = cost(config.price, input, output); const x = await supabase.rpc('tutor_settle', { p_id: booked.id, p_input: input, p_output: output, p_cost_micros: c }); if (x.error) console.error('tutor usage:', x.error.code); return c }
  if (!r.ok) { if (r.billed === 'yes') await settle(r.input, r.output); else if (r.billed === 'no') await settle(0, 0); return { error: r.message, reason: 'failed' } } // unknown: the booking stays
  const spent = booked.spent + (await settle(r.input, r.output)); let json: unknown = null; if (schema) try { json = JSON.parse(r.text) } catch { /* reported below */ }
  const quiz = mode === 'quiz' ? { items: readQuiz(json), objective } : undefined; const marks = mode === 'teach' ? readMarks(json) : undefined; if ((quiz && !quiz.items.length) || marks === null) return { error: 'The answer was not usable. Try again.', reason: 'failed' }
  const answer = schema ? undefined : clean(r.text, sources); const stored = schema ? JSON.stringify({ ...(quiz ? { quiz } : {}), ...(marks ? { marks } : {}), sources }) : answer!
  if (!conversation) { const c = await supabase.from('tutor_conversations').insert({ title: cut(text || titleFor(ref) || MODES[mode].label, 90), context: { mode, level, ref } }).select('id').single(); conversation = c.error ? null : (c.data.id as string) }
  if (conversation) { const at = Date.now(); const x = await supabase.from('tutor_messages').insert([{ conversation_id: conversation, role: 'user', body: text || MODES[mode].label, created_at: new Date(at).toISOString() }, { conversation_id: conversation, role: 'assistant', body: stored, input_tokens: r.input, output_tokens: r.output, created_at: new Date(at + 1).toISOString() }]); if (x.error) console.error('tutor messages:', x.error.code) }
  return { text: answer, quiz, marks, sources, conversation, cut: r.cut, spent, limit: config.monthMicros }
}
function titleFor(ref: Ref | null) { return !ref ? '' : ref.kind === 'section' ? [partAt(`${ref.lesson}#${ref.anchor}`)?.title, lessonById.get(ref.lesson)?.title].filter(Boolean).join(', in ') : ref.kind === 'question' ? (questionById.get(ref.id)?.stem ?? '') : ref.kind === 'practical' ? (practicalById.get(ref.id)?.title ?? '') : (lessonById.get(ref.lesson)?.title ?? '') }
