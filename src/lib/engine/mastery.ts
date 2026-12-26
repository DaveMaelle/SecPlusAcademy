// Topic mastery. The full explanation lives in ARCHITECTURE.md ("How mastery is calculated") and on the Analytics page.
export type Evidence = { key: string; topics: string[]; difficulty: number; credit: number; confidence: number | null; at: number; practical?: boolean }
export type MasteryState = 'not started' | 'introduced' | 'learning' | 'developing' | 'proficient' | 'mastered' | 'revision required'
export type TopicMastery = { score: number; state: MasteryState; distinct: number; hard: number; lastSuccess: number | null; attempts: number }

export const M = {
  difficultyWeight: { 1: 1, 2: 1.5, 3: 2.25, 4: 3 } as Record<number, number>,
  practicalFactor: 1.5, // applying a skill says more than recognising an answer
  repeatFactor: 0.3, // seeing the same question again proves little
  guessCredit: 0.5, // a correct answer marked "guessing" earns half
  priorWeight: 2, // starts everyone at zero, so two lucky answers cannot look like mastery
  halfLifeDays: 45, developing: 0.4, proficient: 0.65, mastered: 0.85, minDistinct: 3, minHard: 1, staleDays: 30,
}
const DAY = 86_400_000

export function topicMastery(evidence: Evidence[], opened: boolean, now: number): TopicMastery {
  if (!evidence.length) return { score: 0, state: opened ? 'introduced' : 'not started', distinct: 0, hard: 0, lastSuccess: null, attempts: 0 }
  const byKey = new Map<string, Evidence[]>()
  for (const e of [...evidence].sort((a, b) => a.at - b.at)) byKey.set(e.key, [...(byKey.get(e.key) ?? []), e])
  let num = 0; let den = M.priorWeight; let hard = 0; let lastSuccess: number | null = null; let distinctRight = 0
  for (const runs of byKey.values()) {
    // One item can never count more than once: its first answer at full weight, or its latest at the repeat weight.
    const latest = runs[runs.length - 1]; const use = [{ e: runs[0], f: 1 }, ...(runs.length > 1 ? [{ e: latest, f: M.repeatFactor }] : [])]
    for (const { e, f } of use) {
      const w = (M.difficultyWeight[e.difficulty] ?? 1) * f * (e.practical ? M.practicalFactor : 1) * 0.5 ** ((now - e.at) / DAY / M.halfLifeDays)
      num += w * e.credit * (e.confidence === 1 ? M.guessCredit : 1); den += w
    }
    if (latest.credit >= 0.8) { distinctRight++; if (latest.difficulty >= 3) hard++ }
    for (const r of runs) if (r.credit >= 0.8) lastSuccess = Math.max(lastSuccess ?? 0, r.at)
  }
  const score = num / den; const recent = [...evidence].sort((a, b) => b.at - a.at).slice(0, 2)
  let state: MasteryState = score >= M.mastered && distinctRight >= M.minDistinct && hard >= M.minHard ? 'mastered' : score >= M.proficient ? 'proficient' : score >= M.developing ? 'developing' : 'learning'
  const strong = distinctRight >= M.minDistinct && lastSuccess !== null
  if (strong && now - lastSuccess! > M.staleDays * DAY) state = 'revision required'
  if (strong && recent.length === 2 && recent.every((r) => r.credit < 0.5)) state = 'revision required'
  return { score, state, distinct: byKey.size, hard, lastSuccess, attempts: evidence.length }
}
