import { describe, expect, it } from 'vitest'
import { annualLoss, availability, controlValue, downtimeHours, isRight, num, readNumber, RISK_KINDS, riskExercise, singleLoss, usd, type RiskKind } from '@/lib/engine/risk'

// Small deterministic generator, so that a failure can be repeated.
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const money = (s: string) => [...s.matchAll(/-?\$[\d,]+(?:\.\d+)?/g)].map((m) => readNumber(m[0])!)

describe('risk formulas', () => {
  it('calculates a worked example by hand', () => {
    // Warehouse $400,000, 30% lost, once in 4 years. With a sprinkler once in 20 years, $12,000 a year.
    const sle = singleLoss(400_000, 30); expect(sle).toBe(120_000); expect(annualLoss(sle, 0.25)).toBe(30_000); expect(annualLoss(sle, 0.05)).toBe(6_000); expect(controlValue(30_000, 6_000, 12_000)).toBe(12_000)
    expect(availability(1990, 10)).toBeCloseTo(99.5, 10); expect(downtimeHours(99.9)).toBeCloseTo(8.76, 10); expect(downtimeHours(99.5)).toBeCloseTo(43.8, 10)
  })
  it('reads the numbers that people type, and refuses everything else', () => {
    expect(['$12,500', '12500', ' 35 % ', '.5', '-300', '−300', '0'].map(readNumber)).toEqual([12500, 12500, 35, 0.5, -300, -300, 0])
    expect(['', 'abc', '12 or 13', '1.2.3', '--4', '$', '1e5'].map(readNumber)).toEqual(['', 'abc', '12 or 13', '1.2.3', '--4', '$', '1e5'].map(() => null))
  })
  it('writes money clearly', () => { expect([12500, -300, 0, 1234.5, -0.001].map(usd)).toEqual(['$12,500', '-$300', '$0', '$1,234.50', '$0']) })
})

describe('random exercises', () => {
  for (const kind of Object.keys(RISK_KINDS) as RiskKind[]) it(`${kind}: 400 exercises are solvable, consistent and graded correctly`, () => {
    for (let seed = 1; seed <= 400; seed++) {
      const e = riskExercise(kind, seeded(seed * 7919)); const words = [e.text, e.ask, e.tip, ...e.steps, ...(e.table?.rows.flat() ?? [])].join(' ')
      expect(e.kind).toBe(kind); expect(words).not.toMatch(/NaN|undefined|Infinity|\$-/); expect(e.steps.length).toBeGreaterThan(0)
      if ('options' in e) { expect(new Set(e.options).size).toBe(e.options.length); expect(e.options).toContain(e.right); expect(e.options.filter((o) => isRight(e, o))).toEqual([e.right]) }
      else {
        expect(Number.isFinite(e.answer)).toBe(true); expect(isRight(e, e.answer)).toBe(true); expect(isRight(e, e.answer * 1.25 + 3)).toBe(false); expect(isRight(e, -e.answer - 5)).toBe(false)
        // Whoever types the rounded result that the solution shows must be marked right.
        expect(isRight(e, readNumber(e.unit === '$' ? usd(e.answer) : num(e.answer, kind === 'aro' ? 3 : 2))!), e.steps.join(' ')).toBe(true)
      }
    }
  })
  it('gives answers that follow from the numbers in the text', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const r = (k: RiskKind) => riskExercise(k, seeded(seed * 104729)); const pct = (s: string) => Number(s.match(/([\d.]+)%/)![1])
      const s = r('sle'); expect('answer' in s && s.answer).toBeCloseTo((money(s.text)[0] * pct(s.text)) / 100, 6)
      const f = r('ef'); expect('answer' in f && f.answer).toBeCloseTo((100 * money(f.text)[1]) / money(f.text)[0], 6)
      const c = r('control'); const [one, cost] = money(c.text); const [b, a] = [...c.text.matchAll(/([\d.]+) times a year/g)].map((m) => Number(m[1])); expect('answer' in c && c.answer).toBeCloseTo(one * b - one * a - cost, 6)
      const best = r('best'); const total = money(best.text)[0]; const vals = best.table!.rows.map(([n, after, y]) => [n, total - readNumber(after)! - readNumber(y)!] as const).sort((x, y) => y[1] - x[1]); expect('right' in best && best.right).toBe(`Control ${vals[0][0]}`); expect(vals[0][1]).toBeGreaterThan(vals[1][1])
      const bia = r('bia'); const lim = bia.table!.rows.map((x) => [x[0], parseInt(x[1])] as const).sort((x, y) => x[1] - y[1]); expect('right' in bia && bia.right).toBe(lim[0][0]); expect(lim[0][1]).toBeLessThan(lim[1][1])
    }
  })
})
