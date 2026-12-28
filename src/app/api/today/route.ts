import { flashcards } from '@/lib/server/content'
import { savedPlan } from '@/lib/server/plan'
import { localDay } from '@/lib/server/progress'
import { requireUser } from '@/lib/server/session'
import { all, must } from '@/lib/server/supabase'

/** What the top bar shows on every page: today's study time, and what is waiting. */
export async function GET() {
  const { supabase, timeZone, prefs } = await requireUser(); const now = Date.now(); const today = localDay(now, timeZone); const live = new Set(flashcards.map((c) => `c:${c.id}`))
  const [time, cards, open, plan] = await Promise.all([all<{ started_at: string; seconds: number }>((a, b) => supabase.from('study_sessions').select('started_at,seconds').gte('started_at', new Date(now - 36 * 3_600_000).toISOString()).order('started_at').order('id').range(a, b)),
    all<{ card_key: string }>((a, b) => supabase.from('flashcard_schedules').select('card_key').eq('suspended', false).lte('due_at', new Date(now).toISOString()).order('card_key').range(a, b)), supabase.from('exam_attempts').select('id,title,expires_at').eq('status', 'in_progress').order('started_at', { ascending: false }).limit(5), savedPlan()])
  const exam = (must(open) as { id: string; title: string; expires_at: string | null }[]).find((e) => !e.expires_at || Date.parse(e.expires_at) > now); const days = plan ? Math.round((Date.parse(`${plan.settings.examDate}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000) : null
  return Response.json({ seconds: time.filter((s) => localDay(s.started_at, timeZone) === today).reduce((a, s) => a + s.seconds, 0), goal: prefs.daily_minutes, due: cards.filter((c) => c.card_key[0] === 'u' || live.has(c.card_key)).length, exam: exam ? { id: exam.id, title: exam.title } : null, days: days !== null && days >= 0 ? days : null }, { headers: { 'Cache-Control': 'private, no-store' } })
}
