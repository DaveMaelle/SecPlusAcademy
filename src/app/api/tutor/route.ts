import { ask } from '@/lib/server/tutor'

export const maxDuration = 120 // an answer can take a while
export async function POST(request: Request) {
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
  const origin = request.headers.get('origin'); if (origin && new URL(origin).host !== (request.headers.get('x-forwarded-host') ?? request.headers.get('host'))) return json({ error: 'Wrong origin' }, 403)
  return json(await ask(await request.json().catch(() => null)))
}
