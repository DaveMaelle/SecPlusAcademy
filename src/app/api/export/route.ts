import { requireUser } from '@/lib/server/session'
import { must } from '@/lib/server/supabase'

// A cell that starts with = + - @ could run as a formula when a spreadsheet opens the file, so it gets a leading apostrophe.
const cell = (v: unknown) => { let s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
export async function GET(request: Request) {
  const { supabase } = await requireUser(); const q = new URL(request.url).searchParams; const tables = must(await supabase.rpc('export_my_data')) as Record<string, Record<string, unknown>[]>; const day = new Date().toISOString().slice(0, 10)
  const send = (body: string, type: string, name: string) => new Response(body, { headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store' } })
  if (q.get('format') === 'csv') { const t = q.get('table') ?? ''; const rows = tables[t]; if (!rows) return new Response('Unknown table', { status: 404 }); const cols = Object.keys(rows[0] ?? {}); return send([cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n'), 'text/csv; charset=utf-8', `${t}-${day}.csv`) }
  return send(JSON.stringify({ format: 'security-plus-academy-backup', version: 1, exported_at: new Date().toISOString(), tables }), 'application/json', `security-plus-academy-${day}.json`)
}
