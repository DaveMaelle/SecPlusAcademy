import { createHash } from 'node:crypto'
import { decideReview, sane, type Saved } from '@/lib/engine/offline'
import { gradeQuestion } from '@/lib/engine/grade'
import { Batch, type Pack, type Status } from '@/lib/offline/types'
import { diagramById, flashcards, lessonById, lessons, manifest, questionById, questions, release } from '@/lib/server/content'
import { history, lessonProgress, schedules } from '@/lib/server/progress'
import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

const owner = (id: string) => createHash('sha256').update(id).digest('hex').slice(0, 24)
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })

/** One domain for reading and practicing without internet. One domain at a time, because a response may have at most 4.5 MB on Vercel. */
export async function GET(request: Request) {
  const { supabase, id } = await requireUser(); const d = manifest.domains.find((x) => x.id[0] === new URL(request.url).searchParams.get('domain')); if (!d) return json({ error: 'Unknown domain' }, 404)
  // The package contains the answers of the questions, so it is not available during a timed exam.
  const open = must(await supabase.from('exam_attempts').select('id,expires_at').eq('status', 'in_progress')) as { id: string; expires_at: string | null }[]
  if (open.some((e) => e.expires_at && Date.parse(e.expires_at) > Date.now())) return json({ error: 'A timed exam is running. The package contains answers, so finish the exam first.' }, 409)
  const [lp, h, sc, own] = await Promise.all([lessonProgress(), history(), schedules(), supabase.from('user_flashcards').select('id,objective_id,front,back')]); const read = new Map(lp.map((l) => [l.lesson_id, l.sections_read])); const plan = new Map(sc.map((s) => [s.card_key, s])); const mine = (o: string) => o[0] === d.id[0]
  const ls = lessons.filter((l) => mine(l.objective)); const figures = new Set(ls.flatMap((l) => [...l.body.matchAll(/::diagram\{#([\w-]+)\}/g)].map((m) => m[1])))
  const cards = [...flashcards.filter((c) => mine(c.objective)).map((c) => ({ key: `c:${c.id}`, objective: c.objective as string | null, front: c.front, back: c.back })), ...(must(own) as { id: string; objective_id: string | null; front: string; back: string }[]).filter((c) => (c.objective_id ? mine(c.objective_id) : d.id[0] === '1')).map((c) => ({ key: `u:${c.id}`, objective: c.objective_id, front: c.front, back: c.back }))]
  const pack: Pack = {
    version: 1, domain: d.id[0], title: d.title, release: release.hash, owner: owner(id), at: new Date().toISOString(),
    lessons: ls.map((l) => ({ id: l.id, title: l.title, objective: l.objective, minutes: l.minutes, body: l.body, sections: l.sections, read: read.get(l.id) ?? [] })), diagrams: Object.fromEntries([...figures].map((f) => [f, diagramById.get(f)!])),
    questions: questions.filter((q) => mine(q.objective)).map((q) => ({ id: q.id, hash: q.hash, objective: q.objective, level: q.difficulty, scenario: q.scenario, stem: q.stem, select: q.select, seen: h.has(q.id), explanation: q.explanation, choices: q.choices.map(({ id: c, text, correct, why }) => ({ id: c, text, correct: !!correct, why })) })),
    cards: cards.filter((c) => !plan.get(c.key)?.suspended).map((c) => { const s = plan.get(c.key); return { ...c, due: s?.due_at ?? null, reps: s?.reps ?? 0, state: s?.state ?? null } }),
  }
  return json(pack)
}

/** Takes results that were produced offline. Every entry gets its own status, and sending the same batch twice changes nothing. */
export async function POST(request: Request) {
  const origin = request.headers.get('origin'); if (origin && new URL(origin).host !== (request.headers.get('x-forwarded-host') ?? request.headers.get('host'))) return json({ error: 'Wrong origin' }, 403)
  const { supabase, id } = await requireUser(); const b = Batch.safeParse(await request.json().catch(() => null)); if (!b.success) return json({ error: 'Unreadable data' }, 400)
  if (b.data.owner !== owner(id)) return json({ error: 'These results belong to a different account.' }, 409)
  const now = Date.now(); const results: { id: string; status: Status }[] = []; const known = new Map<string, Saved>(); const resent = new Set<string>()
  // If an earlier answer of ours got lost on the way, the card already carries the time of a review in this batch. That is our own work, not another device's.
  const ours = new Set(b.data.entries.flatMap((e) => (e.type === 'review' ? [`${e.key} ${e.at}`] : []))); const mineAlready = (key: string, s: Saved) => !!s.state?.last_review && ours.has(`${key} ${Date.parse(s.state.last_review as string)}`)
  for (const e of [...b.data.entries].sort((x, y) => x.at - y.at)) {
    const at = sane(e.at, now); const say = (status: Status) => results.push({ id: e.id, status }); if (at === null) { say('invalid'); continue }
    if (e.type === 'answer') {
      const q = questionById.get(e.question); if (!q || q.hash !== e.hash) { say(q ? 'changed' : 'invalid'); continue }
      const selected = e.selected.filter((s) => q.choices.some((c) => c.id === s)); if (!selected.length) { say('invalid'); continue }
      must({ ...(await supabase.from('question_attempts').upsert({ id: e.id, question_id: q.id, content_hash: q.hash, selected, is_correct: gradeQuestion(q, selected), confidence: e.confidence, hint_used: false, ms_spent: e.ms, answered_at: new Date(at).toISOString() }, { onConflict: 'id', ignoreDuplicates: true })), data: true }); say('saved')
    } else if (e.type === 'section') {
      if (!lessonById.get(e.lesson)?.sections.some((s) => s.anchor === e.anchor)) { say('invalid'); continue }
      must({ ...(await supabase.rpc('touch_lesson', { p_lesson: e.lesson, p_anchor: e.anchor, p_seconds: 0, p_read: true })), data: true }); say('saved')
    } else {
      let s = known.get(e.key); if (!s) { const r = await supabase.from('flashcard_schedules').select('state,reps').eq('card_key', e.key).maybeSingle(); if (r.error) must(r); s = { state: (r.data?.state as Saved['state']) ?? null, reps: (r.data?.reps as number) ?? 0 }; if (mineAlready(e.key, s)) resent.add(e.key) }
      const x = decideReview(s, e.rating as 1 | 2 | 3 | 4, at); if (x.kind !== 'apply') { known.set(e.key, s); say(x.kind === 'duplicate' || resent.has(e.key) ? 'saved' : 'newer'); continue }
      const r = await supabase.rpc('record_flashcard_review', { p_card_key: e.key, p_rating: e.rating, p_state: x.state, p_due: x.due.toISOString(), p_expected_reps: s.reps })
      if (r.error && r.error.code !== 'PT409') must(r); if (r.error) { known.delete(e.key); say('newer'); continue } // reviewed on another device in this very moment
      known.set(e.key, { state: x.state, reps: s.reps + 1 }); say('saved')
    }
  }
  return json({ results })
}
