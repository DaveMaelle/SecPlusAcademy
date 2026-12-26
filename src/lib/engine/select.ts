// Exam assembly. Pure functions over a list of candidates, with an injectable random source so tests are repeatable.
export type Candidate = { id: string; domain: string; objective: string; topics: string[]; difficulty: number }
export type History = { lastAt: number; lastCorrect: boolean; wrong: number; seen: number; lowConfidence: boolean; slow: boolean }
export type Rng = () => number

export function shuffle<T>(xs: readonly T[], rng: Rng): T[] {
  const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a
}

/** Splits `total` across weights so the parts always add up exactly (largest remainder method). */
export function apportion(total: number, weights: Record<string, number>): Record<string, number> {
  const sum = Object.values(weights).reduce((a, b) => a + b, 0)
  const raw = Object.entries(weights).map(([k, w]) => ({ k, v: (total * w) / sum }))
  const out = Object.fromEntries(raw.map(({ k, v }) => [k, Math.floor(v)])); let left = total - Object.values(out).reduce((a, b) => a + b, 0)
  for (const { k } of raw.sort((a, b) => (b.v % 1) - (a.v % 1) || a.k.localeCompare(b.k))) { if (left-- <= 0) break; out[k]++ }
  return out
}

/** Unseen first, then the ones not seen for longest. */
export function pickFresh(pool: Candidate[], n: number, h: Map<string, History>, rng: Rng) {
  return shuffle(pool, rng).sort((a, b) => (h.get(a.id)?.lastAt ?? 0) - (h.get(b.id)?.lastAt ?? 0)).slice(0, n)
}

/** Fills each domain's quota from the official weights. Returns null when a domain cannot supply its share: never fakes a blueprint. */
export function pickBlueprint(pool: Candidate[], n: number, weights: Record<string, number>, h: Map<string, History>, rng: Rng): Candidate[] | null {
  const quota = apportion(n, weights); const out: Candidate[] = []
  for (const [d, k] of Object.entries(quota)) { const got = pickFresh(pool.filter((q) => q.domain === d), k, h, rng); if (got.length < k) return null; out.push(...got) }
  return shuffle(out, rng)
}

export function weakness(q: Candidate, h: History | undefined, mastery: Map<string, number>, now: number): number {
  const m = q.topics.reduce((s, t) => s + (mastery.get(t) ?? 0), 0) / q.topics.length
  let s = (1 - m) * 3; if (!h) return s + 1
  if (!h.lastCorrect) s += 3; s += Math.min(h.wrong, 3) * 0.7; if (h.lowConfidence) s += 1; if (h.slow) s += 0.5
  if (h.lastCorrect) s += Math.min((now - h.lastAt) / 86_400_000 / 30, 1) - 1
  return s
}
export function pickWeak(pool: Candidate[], n: number, h: Map<string, History>, mastery: Map<string, number>, now: number, rng: Rng) {
  return shuffle(pool, rng).map((q) => ({ q, s: weakness(q, h.get(q.id), mastery, now) })).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.q)
}
