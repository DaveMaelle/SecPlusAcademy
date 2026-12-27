import { toIcs } from '@/lib/engine/plan'
import { currentPlan } from '@/lib/server/plan'

export async function GET(request: Request) {
  const c = await currentPlan(); if (!c || c.past) return new Response('There is no plan to export.', { status: 404 })
  return new Response(toIcs(c.plan, c.settings, new URL(request.url).origin, new Date()), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="security-plus-study-plan.ics"', 'Cache-Control': 'private, no-store' } })
}
