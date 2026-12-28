import { search } from '@/lib/engine/search'
import { index } from '@/lib/server/docs'
import { requireUser } from '@/lib/server/session'

/** Suggestions for the search box: the same index as the search page, so never a practice question or an answer. */
export async function GET(request: Request) {
  await requireUser(); const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100)
  return Response.json(q.length < 2 ? [] : search(index(), q, 7).map((h) => ({ kind: h.kind, title: h.title, href: h.href, objective: h.objective })), { headers: { 'Cache-Control': 'private, no-store' } })
}
