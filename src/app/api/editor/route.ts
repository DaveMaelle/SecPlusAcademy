import { release } from '@/lib/server/content'
import { correctionsAvailable, correctionState } from '@/lib/server/corrections'
import type { Row } from '@/lib/server/editor'
import { isOwner, requireUser, timedExamRunning } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

/** The live corrections as a file for scripts/apply-corrections.ts, which writes them into the content in Git. */
export async function GET() {
  const { supabase } = await requireUser(); if (!(await isOwner()) || !correctionsAvailable()) return new Response('Not found', { status: 404 }); if (await timedExamRunning()) return Response.json({ error: 'A timed exam is running. This file contains answers, so finish the exam first.' }, { status: 409 })
  const rows = (must(await supabase.from('content_corrections').select('*').eq('status', 'live').order('published_at')) as Row[]).filter((r) => correctionState(r.id)?.state !== 'merged')
  const file = { format: 'security-plus-academy/corrections', version: 1, release: release.hash, exported_at: new Date().toISOString(), items: rows.map((r) => ({ kind: r.kind, id: r.content_id, objective: r.objective, hidden: r.hidden, hash: r.content_hash, base: r.base_hash, note: r.note, source: r.source })) }
  return new Response(JSON.stringify(file, null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="corrections.json"', 'Cache-Control': 'private, no-store' } })
}
