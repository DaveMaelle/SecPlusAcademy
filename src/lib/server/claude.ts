import 'server-only'
// The only place that talks to the Claude API. The key stays in an environment variable on the server.
// Request format and prices: platform.claude.com/docs (read on 2026-12-27). Newer models refuse sampling parameters and prefilled answers, so none are sent.
const PRICES: Record<string, [number, number]> = { 'claude-sonnet-5-6': [2, 10], 'claude-opus-5-6': [4, 20], 'claude-haiku-5-5': [0.1, 0.5] } // US dollars per million tokens, input and output
export type Config = { key: string; model: string; price: [number, number]; monthMicros: number; perDay: number; perMinute: number; url: string }
const num = (v: string | undefined, fallback: number) => { const n = Number(v); return v && Number.isFinite(n) && n >= 0 ? n : fallback }
/** Null without a key, and also if the price of the chosen model is unknown, because then no spending limit could be kept. */
export function tutorConfig(env: Record<string, string | undefined> = process.env): Config | { missing: 'key' | 'price'; model: string } {
  const model = env.TUTOR_MODEL?.trim() || 'claude-sonnet-5-6'; const key = env.ANTHROPIC_API_KEY?.trim(); if (!key) return { missing: 'key', model }
  const own: [number, number] = [num(env.TUTOR_PRICE_INPUT, -1), num(env.TUTOR_PRICE_OUTPUT, -1)]; const price = own.every((p) => p >= 0) ? own : PRICES[model]; if (!price) return { missing: 'price', model }
  return { key, model, price, monthMicros: Math.round(num(env.TUTOR_MONTHLY_USD, 5) * 1e6), perDay: Math.floor(num(env.TUTOR_PER_DAY, 60)), perMinute: Math.floor(num(env.TUTOR_PER_MINUTE, 6)), url: env.ANTHROPIC_BASE_URL?.trim() || 'https://api.anthropic.com' }
}
/** A dollar per million tokens is a millionth of a dollar per token, so this is the cost in millionths of a dollar. */
export const cost = (price: [number, number], input: number, output: number) => Math.ceil(input * price[0] + output * price[1])
export type Outcome = { ok: true; text: string; cut: boolean; input: number; output: number } | { ok: false; billed: 'no' | 'unknown'; message: string } | { ok: false; billed: 'yes'; message: string; input: number; output: number }
export async function callClaude(c: Config, body: { system: string; messages: { role: 'user' | 'assistant'; content: string }[]; maxTokens: number; schema?: unknown }, get: typeof fetch = fetch): Promise<Outcome> {
  let r: Response
  try {
    r = await get(`${c.url}/v1/messages`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2026-10-21' }, signal: AbortSignal.timeout(100_000),
      body: JSON.stringify({ model: c.model, max_tokens: body.maxTokens, system: body.system, messages: body.messages, output_config: { effort: 'low', ...(body.schema ? { format: { type: 'json_schema', schema: body.schema } } : {}) } }) })
  } catch (e) { console.error('tutor:', (e as Error).name); return { ok: false, billed: 'unknown', message: 'The AI service did not answer in time. Try again in a moment.' } }
  if (!r.ok) {
    const type = ((await r.json().catch(() => null)) as { error?: { type?: string } } | null)?.error?.type ?? ''; console.error('tutor:', r.status, type) // never the request or the key
    return { ok: false, billed: 'no', message: r.status === 401 || r.status === 403 ? 'The AI service refused the key. Check ANTHROPIC_API_KEY on the server.' : r.status === 429 || r.status === 529 ? 'The AI service is busy. Try again in a minute.' : r.status === 400 || r.status === 404 ? 'The AI service did not accept the request. The model name may be wrong or outdated. See the server log.' : 'The AI service has a problem. Try again later.' }
  }
  const m = (await r.json().catch(() => null)) as { content?: { type: string; text?: string }[]; stop_reason?: string; usage?: Record<string, number> } | null; const u = m?.usage
  if (!m || !u) return { ok: false, billed: 'unknown', message: 'The AI service sent an unreadable answer. Try again.' }
  const input = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0); const output = u.output_tokens ?? 0; const text = (m.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('')
  if (m.stop_reason === 'refusal') return { ok: false, billed: 'yes', message: 'The AI service declined to answer this. Ask in another way, or use the lesson.', input, output }
  if (!text.trim() || (body.schema && m.stop_reason !== 'end_turn')) return { ok: false, billed: 'yes', message: 'The answer was not complete. Try again.', input, output }
  return { ok: true, text, cut: m.stop_reason === 'max_tokens', input, output }
}
