import { describe, expect, it } from 'vitest'
import lessonsJson from '@/generated/lessons.json'
import manifestJson from '@/generated/manifest.json'
import practicalsJson from '@/generated/practicals.json'
import { addDays, fold, makePlan, PACE, SIM_MINUTES, studyDates, toIcs, weekday, whatWouldFit, type PlanInput, type PlanSettings } from '@/lib/engine/plan'

const m = manifestJson as unknown as { domains: { id: string; weightPercent: number; objectives: { id: string; title: string }[] }[] }
const all = lessonsJson as unknown as { id: string; title: string; objective: string; minutes: number }[]
const input = (o: Partial<PlanInput> = {}): PlanInput => ({ today: '2027-01-04', lessons: all.map(({ id, title, objective, minutes }) => ({ id, title, objective, minutes })), practicals: practicalsJson as unknown as PlanInput['practicals'], weak: [], weights: Object.fromEntries(m.domains.map((d) => [d.id, d.weightPercent])), ...o })
const settings = (o: Partial<PlanSettings> = {}): PlanSettings => ({ examDate: '2027-06-30', days: [1, 2, 3, 4, 5], minutes: 90, start: '18:30', pace: 'steady', focus: [], off: [], ...o })
const kinds = (p: ReturnType<typeof makePlan>, k: string) => p.days.flatMap((d, i) => d.items.filter((x) => x.kind === k).map((x) => ({ ...x, i, date: d.date })))

describe('study planner', () => {
  it('uses only chosen weekdays, no free days, and never the exam day', () => {
    const s = settings({ days: [1, 3, 6], off: ['2027-01-06', '2027-02-01'] }); const p = makePlan(s, input()); expect(p.days.length).toBeGreaterThan(50)
    for (const d of p.days) { expect([1, 3, 6]).toContain(weekday(d.date)); expect(s.off).not.toContain(d.date); expect(d.date < s.examDate).toBe(true); expect(d.date >= '2027-01-04').toBe(true) }
  })
  it('gives every lesson its full time when the time is enough, and every objective a lab, a PBQ and practice', () => {
    const p = makePlan(settings(), input()); expect(p.fits).toBe(true); expect(p.stage).toBe('full'); const got = new Map<string, number>(); for (const l of kinds(p, 'lesson')) got.set(l.href, (got.get(l.href) ?? 0) + l.minutes)
    for (const l of all) expect(got.get(`/lessons/${l.id}`), l.id).toBe(Math.max(5, Math.round(l.minutes / 5) * 5))
    for (const o of m.domains.flatMap((d) => d.objectives)) expect(kinds(p, 'practice').filter((x) => x.href.includes(`objective=${o.id}&`)), o.id).toHaveLength(1)
    expect(kinds(p, 'domain exam')).toHaveLength(5); expect(new Set([...kinds(p, 'lab'), ...kinds(p, 'pbq')].map((x) => x.href)).size).toBeGreaterThanOrEqual(56)
  })
  it('puts practice behind the last lesson of its objective, and the exam behind the last lesson of its domain', () => {
    const p = makePlan(settings(), input()); const order = p.days.flatMap((d) => d.items); const lastLesson = (test: (o: string) => boolean) => order.findLastIndex((x) => x.kind === 'lesson' && test(all.find((l) => x.href === `/lessons/${l.id}`)!.objective))
    order.forEach((x, i) => { if (x.kind === 'practice') { const o = x.href.match(/objective=([\d.]+)/)![1]; expect(i, x.title).toBeGreaterThan(lastLesson((k) => k === o)) } if (x.kind === 'domain exam') { const d = x.href.match(/domain=(\d)/)![1]; expect(i, x.title).toBeGreaterThan(lastLesson((k) => k[0] === d)) } })
  })
  it('plans simulations for the last part, spaced, and keeps the last two days free of them', () => {
    const p = makePlan(settings(), input()); const s = kinds(p, 'simulation'); expect(s.length).toBeGreaterThanOrEqual(3); expect(Math.max(...s.map((x) => x.i))).toBeLessThan(p.days.length - 2); s.slice(1).forEach((x, k) => expect(x.i - s[k].i).toBe(4)); expect(s[0].date > p.lessonsDone!).toBe(true); expect(p.days.at(-1)!.items.map((i) => i.kind)).toEqual(['cards', 'light review'])
  })
  it('holds the daily limit in hundreds of random plans', () => {
    let seed = 7; const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n }
    for (let k = 0; k < 300; k++) {
      const days = [0, 1, 2, 3, 4, 5, 6].filter(() => rnd(2)); if (!days.length) days.push(3); const s = settings({ days, minutes: 20 + rnd(30) * 5, examDate: addDays('2027-01-04', 1 + rnd(300)), pace: (['thorough', 'steady', 'brisk'] as const)[rnd(3)], focus: rnd(3) ? [] : ['4.6', '2.4'] })
      const p = makePlan(s, input({ lessons: input().lessons.slice(rnd(92)), weak: rnd(2) ? [{ objective: '1.4', score: 0.3 }] : [] })); expect(p.days.map((d) => d.date)).toEqual(studyDates(s, '2027-01-04'))
      for (const d of p.days) { const single = d.items.find((i) => ['simulation', 'domain exam', 'practice', 'pbq'].includes(i.kind)); expect(d.minutes, JSON.stringify([s, d])).toBeLessThanOrEqual(single?.kind === 'simulation' ? Math.max(SIM_MINUTES + 15, s.minutes) : single ? Math.max(s.minutes + 5, single.minutes + 25) : s.minutes + 5); expect(d.items.length).toBeGreaterThan(0); expect(d.minutes).toBe(d.items.reduce((a, i) => a + i.minutes, 0)); for (const i of d.items) expect(i.kind === 'catch-up' || i.minutes >= 5, JSON.stringify(i)).toBe(true) }
      if (p.fits) expect(p.left).toEqual([])
    }
  })
  it('says openly what does not fit, and names what would', () => {
    const s = settings({ examDate: '2027-02-15', minutes: 45 }); const x = input(); const p = makePlan(s, x); expect(p.fits).toBe(false); expect(p.stage).toBe('lessons'); expect(p.left.length).toBeGreaterThan(20); expect(p.notes.join()).toContain('very short'); expect(kinds(p, 'simulation').length).toBeGreaterThan(0)
    const e = whatWouldFit(s, x); expect(makePlan({ ...s, examDate: e.examDate! }, x).fits).toBe(true); if (e.minutes) expect(makePlan({ ...s, minutes: e.minutes }, x).fits).toBe(true)
  })
  it('moves missed work into the remaining days', () => {
    const s = settings({ examDate: '2027-08-31' }); const before = makePlan(s, input()); const after = makePlan(s, input({ today: addDays('2027-01-04', 14) })); expect(after.fits).toBe(true); expect(after.days[0].items.some((i) => i.title.startsWith(all[0].title))).toBe(true); expect(after.lessonsDone! > before.lessonsDone!).toBe(true)
  })
  it('puts priorities first, repeats weak objectives, and follows the pace', () => {
    const p = makePlan(settings({ focus: ['4.6'] }), input({ weak: [{ objective: '2.1', score: 0.2 }] })); expect(p.days[0].items.find((i) => i.kind === 'lesson')!.href).toContain('/lessons/4.6'); expect(kinds(p, 'weak').filter((w) => w.title.startsWith('Repeat')).length).toBe(3); expect(kinds(p, 'weak').some((w) => w.title.startsWith('Repeat objective 2.1'))).toBe(true)
    const time = (pace: keyof typeof PACE) => kinds(makePlan(settings({ pace }), input()), 'lesson').reduce((a, l) => a + l.minutes, 0); expect(time('brisk')).toBeLessThan(time('steady')); expect(time('steady')).toBeLessThan(time('thorough'))
  })
  it('works with everything finished, and with a single day', () => {
    const p = makePlan(settings(), input({ lessons: [], practicals: [] })); expect(p.fits).toBe(true); expect(p.lessonsDone).toBe('2027-01-04'); expect(kinds(p, 'simulation').length).toBeGreaterThan(5); expect(makePlan(settings({ examDate: '2027-01-05' }), input()).days).toHaveLength(1); expect(makePlan(settings({ examDate: '2027-01-05', days: [3] }), input()).days).toHaveLength(0)
  })
})
describe('calendar export', () => {
  const s = settings({ start: '23:15' }); const ics = toIcs(makePlan(s, input()), s, 'https://example.test', new Date('2027-01-04T10:00:00Z'))
  it('keeps lines at 75 bytes and uses the right line ends', () => { expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true); expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/); for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75); const long = fold(`SUMMARY:${'ä'.repeat(100)}`); expect(long.replace(/\r\n /g, '')).toBe(`SUMMARY:${'ä'.repeat(100)}`) })
  it('has one event a day with stable, unique ids, and ends after it starts, also over midnight', () => {
    const flat = ics.replace(/\r\n /g, ''); const uids = [...flat.matchAll(/UID:(.+)\r\n/g)].map((x) => x[1]); expect(new Set(uids).size).toBe(uids.length); expect(uids).toContain('exam-day@security-plus-academy'); expect(uids).toContain('2027-01-04@security-plus-academy')
    const a = [...flat.matchAll(/DTSTART:(\d{8}T\d{6})\r\nDTEND:(\d{8}T\d{6})/g)]; expect(a.length).toBe(uids.length - 1); for (const [, b, e] of a) expect(e > b).toBe(true); expect(a[0][1]).toBe('20270104T231500'); expect(a[0][2].startsWith('20270105T00')).toBe(true); expect(flat).toContain('DTSTART;VALUE=DATE:20270630')
  })
  it('escapes text', () => { const p = makePlan(settings(), input({ lessons: [{ id: '1.1-x', title: 'A, b; c\\d', objective: '1.1', minutes: 30 }] })); expect(toIcs(p, settings(), 'https://e.test', new Date()).replace(/\r\n /g, '')).toContain('SUMMARY:Security+: A\\, b\\; c\\\\d') })
})
