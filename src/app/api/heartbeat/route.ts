import { z } from 'zod'
import { requireUser } from '@/lib/server/session'

const Beat = z.object({ activity: z.enum(['lesson', 'practice', 'exam', 'flashcards', 'practical']), ref: z.string().max(200).nullable(), seconds: z.number().int().min(1).max(120), anchor: z.string().max(200).nullable() })
export async function POST(request: Request) {
  // Cookies are SameSite=Lax, which already blocks cross-site POSTs. Checking the origin as well costs nothing.
  const origin = request.headers.get('origin'); const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host'); if (!origin || new URL(origin).host !== host) return new Response(null, { status: 403 })
  const b = Beat.safeParse(await request.json().catch(() => null)); if (!b.success) return new Response(null, { status: 400 }); const { supabase } = await requireUser(); const { activity, ref, seconds, anchor } = b.data
  const r = await Promise.all([supabase.rpc('log_study', { p_activity: activity, p_ref: ref, p_seconds: seconds }), activity === 'lesson' && ref ? supabase.rpc('touch_lesson', { p_lesson: ref, p_anchor: anchor, p_seconds: seconds, p_read: false }) : { error: null }])
  return new Response(null, { status: r.some((x) => x.error) ? 503 : 204 })
}
