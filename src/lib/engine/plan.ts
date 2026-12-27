// The study planner. A pure function: the same settings and the same progress always give the same plan.
// Only the settings are stored. The plan is calculated again from real progress on every visit, so missed sessions and weak results
// move into the remaining days by themselves, and the plan can never disagree with what was actually done.
export type Pace = 'thorough' | 'steady' | 'brisk'
export type PlanSettings = { examDate: string; days: number[]; minutes: number; start: string; pace: Pace; focus: string[]; off: string[] }
export type PlanInput = {
  today: string
  lessons: { id: string; title: string; objective: string; minutes: number }[] // unfinished parts only, in curriculum order
  practicals: { id: string; title: string; objective: string; minutes: number; kind: string }[] // not solved yet
  weak: { objective: string; score: number }[] // measured results below the target, weakest first
  weights: Record<string, number>
}
export type ItemKind = 'cards' | 'lesson' | 'practice' | 'lab' | 'pbq' | 'weak' | 'domain exam' | 'mixed exam' | 'simulation' | 'catch-up' | 'light review'
export type PlanItem = { kind: ItemKind; title: string; href: string; minutes: number }
export type PlanDay = { date: string; items: PlanItem[]; minutes: number }
export type Stage = 'full' | 'lean' | 'lessons'
export type Plan = { days: PlanDay[]; stage: Stage; fits: boolean; planned: number; left: { title: string; objective: string; minutes: number }[]; lessonsDone: string | null; notes: string[] }

export const PACE: Record<Pace, { label: string; factor: number; text: string }> = {
  thorough: { label: 'Thorough', factor: 1.25, text: 'A quarter more time for each lesson, for notes and repetition.' },
  steady: { label: 'Steady', factor: 1, text: 'The reading times that are printed on the lessons.' },
  brisk: { label: 'Brisk', factor: 0.8, text: 'A fifth less time, for subjects that you know already. Practice sets use the harder levels.' },
}
/** The order of the domains: the basics first, then the two domains that make up half of the exam. */
export const DOMAIN_ORDER = ['1.0', '2.0', '4.0', '3.0', '5.0']
export const SIM_MINUTES = 90
const DAY = 86_400_000
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10)
export const weekday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay()
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY)
const domainOf = (o: string) => `${o[0]}.0`

/** All study days from today to the day before the exam. */
export function studyDates(s: Pick<PlanSettings, 'examDate' | 'days' | 'off'>, today: string) {
  const out: string[] = []; const off = new Set(s.off)
  for (let d = today; d < s.examDate && out.length < 800; d = addDays(d, 1)) if (s.days.includes(weekday(d)) && !off.has(d)) out.push(d)
  return out
}

/** Tries the complete program first. If the time is too short, it leaves out labs and PBQs, then the domain exams, and never silently. */
export function makePlan(s: PlanSettings, x: PlanInput): Plan {
  for (const stage of ['full', 'lean', 'lessons'] as const) { const p = build(s, x, stage); if (p.fits || stage === 'lessons') return p }
  throw new Error('unreachable')
}
type Work = PlanItem & { split: boolean; rest: number; part: number; objective: string }
function build(s: PlanSettings, x: PlanInput, stage: Stage): Plan {
  const dates = studyDates(s, x.today); const cap = s.minutes; const factor = PACE[s.pace].factor; const notes: string[] = []; const over = 5 // a day may run five minutes longer, so that nothing is cut into crumbs
  const rank = (o: string) => (s.focus.includes(o) ? -1 : DOMAIN_ORDER.indexOf(domainOf(o))); const level = s.pace === 'brisk' ? '&level=3' : ''
  const lessons = x.lessons.map((l, i) => ({ ...l, i, minutes: Math.max(5, Math.round((l.minutes * factor) / 5) * 5) })).sort((a, b) => rank(a.objective) - rank(b.objective) || a.i - b.i)
  const cards = Math.min(20, Math.max(5, Math.round((cap * 0.2) / 5) * 5)); const perDay = cap - cards; const quiz = Math.min(30, Math.max(10, Math.floor((perDay - 10) / 5) * 5))
  // What follows a finished objective or domain: practice, one lab and one PBQ, and a domain exam.
  let queue: Work[] = []; const push = (i: PlanItem, objective: string, split = false) => queue.push({ ...i, objective, split, rest: i.minutes, part: 0 }); const used = new Set<string>()
  lessons.forEach((l, i) => {
    const o = l.objective; const d = domainOf(o); push({ kind: 'lesson', title: l.title, href: `/lessons/${l.id}`, minutes: l.minutes }, o, true); const later = lessons.slice(i + 1); if (later.some((n) => n.objective === o)) return
    push({ kind: 'practice', title: `Practice objective ${o}: 10 questions`, href: `/practice?objective=${o}&n=10${level}`, minutes: 15 }, o)
    if (stage === 'full') for (const kind of ['lab', 'pbq']) { const p = x.practicals.find((p) => p.kind === kind && p.objective === o); if (p) { used.add(p.id); push({ kind: kind as 'lab' | 'pbq', title: p.title, href: `/labs/${p.id}`, minutes: Math.ceil(p.minutes / 5) * 5 }, o, true) } }
    if (stage !== 'lessons' && !later.some((n) => domainOf(n.objective) === d)) push({ kind: 'domain exam', title: `Exam on Domain ${d[0]}: ${quiz} questions in ${quiz} minutes`, href: `/exams?domain=${d[0]}&n=${quiz}#own`, minutes: quiz + 10 }, o)
  })
  const spare = x.practicals.filter((p) => !used.has(p.id)).sort((a, b) => (x.weights[domainOf(b.objective)] ?? 0) - (x.weights[domainOf(a.objective)] ?? 0))
  // The last part belongs to exams and repetition: up to a fifth of the days and at most 20. It becomes shorter when the time is short.
  const [part, most] = { full: [0.2, 20], lean: [0.15, 15], lessons: [0.1, 8] }[stage]; const lastPart = dates.length < 6 ? Math.min(1, dates.length) : Math.min(most, Math.max(3, Math.round(dates.length * part))); const learnDays = dates.length - lastPart
  const days: PlanDay[] = dates.map((date) => ({ date, items: [], minutes: 0 })); let lessonsDone: string | null = lessons.length ? null : x.today; let weakAt = 0; let weakDay = -9; const weakGap = Math.max(2, Math.ceil(6 / Math.max(1, x.weak.length))); const everyDay = s.days.length === 7; const rhythm = everyDay ? 7 : Math.max(4, s.days.length * 2)
  days.forEach((d, i) => {
    const add = (k: PlanItem) => { d.items.push(k); d.minutes += k.minutes }; const room = () => cap - d.minutes; const left = days.length - 1 - i
    if (!left && days.length > 1) { add({ kind: 'cards', title: 'Due flashcards', href: '/flashcards', minutes: cards }); add({ kind: 'light review', title: 'Read your mistake notebook, and stop early', href: '/mistakes', minutes: Math.min(20, Math.max(5, room())) }); return }
    const learning = i < learnDays && queue.length > 0
    if (learning && stage !== 'lessons' && learnDays > 6 && i % rhythm === rhythm - 1) { add({ kind: 'catch-up', title: everyDay ? 'Rest, or finish what was left over' : 'Catch up on what was left over, or take the time off', href: '/', minutes: 0 }); return }
    // A simulation about every fourth study day, and never on the last two days before the exam.
    if (!learning && left >= 2 && left % 4 === 2) { add({ kind: 'simulation', title: 'Certification simulation: 90 items in 90 minutes', href: '/exams', minutes: SIM_MINUTES }); if (room() >= 15) add({ kind: 'light review', title: 'Work through the report', href: '/exams', minutes: 15 }); return }
    add({ kind: 'cards', title: 'Due flashcards', href: '/flashcards', minutes: cards })
    // Measured weak results come back three times with some days in between, weakest first. After that, new results decide.
    if (weakAt < x.weak.length * 3 && i - weakDay >= weakGap && room() >= 25) { const w = x.weak[weakAt++ % x.weak.length]; weakDay = i; add({ kind: 'weak', title: `Repeat objective ${w.objective}: 10 questions, because your results are still low`, href: `/practice?objective=${w.objective}&n=10`, minutes: 15 }) }
    if (learning) {
      for (let guard = 0; guard < 50 && queue.length && room() >= 5; guard++) {
        // Take the first piece that fits today. Practice and exams never move in front of a lesson that they build on.
        const at = queue.slice(0, 4).findIndex((w, k) => (w.split ? w.rest <= room() + over || room() >= 15 : w.minutes <= room() + over || (d.items.length < 2 && w.minutes > perDay + over)) && (w.kind === 'lesson' || queue.slice(0, k).every((q) => q.kind !== 'lesson')))
        if (at < 0) break
        const w = queue[at]; let take = w.split ? (w.rest <= room() + over ? w.rest : room()) : w.minutes; if (w.split && w.rest > take && w.rest - take < 10) take = w.rest - 10 >= 5 ? w.rest - 10 : w.rest
        w.rest -= take; const more = w.split && w.rest > 0; add({ kind: w.kind, title: w.part ? `${w.title} (continued)` : more ? `${w.title} (first part)` : w.title, href: w.href, minutes: take }); w.part++
        if (more) break
        queue = queue.filter((_, k) => k !== at); if (w.kind === 'lesson' && !queue.some((q) => q.kind === 'lesson')) lessonsDone = d.date
      }
      if (queue.length || room() < 15) return
    }
    const n = i % 3; const k = n === 1 ? spare.findIndex((p) => p.minutes <= room() + over) : -1
    if (k >= 0) { const [p] = spare.splice(k, 1); add({ kind: p.kind === 'lab' ? 'lab' : 'pbq', title: p.title, href: `/labs/${p.id}`, minutes: Math.ceil(p.minutes / 5) * 5 }) }
    if (room() >= 25) add(n === 2 ? { kind: 'mixed exam', title: 'Advanced challenge: 20 questions at levels 3 and 4', href: '/exams', minutes: 25 } : { kind: 'mixed exam', title: 'Mixed exam: 20 fresh questions in 20 minutes', href: '/exams', minutes: 25 })
    if (room() >= 15) add({ kind: 'weak', title: 'Weak areas: 10 questions chosen from your results', href: '/practice?pick=weak&n=10', minutes: 15 })
  })
  const left = queue.filter((q) => q.kind === 'lesson').map((q) => ({ title: q.title, objective: q.objective, minutes: q.rest })); const fits = dates.length > 0 && !queue.length
  if (stage === 'lean') notes.push('The time is too short for every lab and PBQ, so this plan leaves them out. Do them on longer days if you can. PBQs are part of the real exam.')
  if (stage === 'lessons') notes.push('The time is very short. This plan contains the lessons, practice questions and simulations, and leaves out labs, PBQs, domain exams and catch-up days.')
  if (cap < SIM_MINUTES && days.some((d) => d.items.some((k) => k.kind === 'simulation'))) notes.push(`A simulation takes ${SIM_MINUTES} minutes in one piece, longer than your usual ${cap}. Keep these days free.`)
  return { days, stage, fits, planned: days.reduce((a, d) => a + d.minutes, 0), left, lessonsDone, notes }
}
/** If it does not fit, what would be enough? Found by trying it, with the same rules. */
export function whatWouldFit(s: PlanSettings, x: PlanInput) {
  let minutes: number | null = null; let examDate: string | null = null
  for (let m = s.minutes + 15; m <= 300 && !minutes; m += 15) if (build({ ...s, minutes: m }, x, 'lessons').fits) minutes = m
  for (let k = 1; k <= 78 && !examDate; k++) { const d = addDays(s.examDate, 7 * k); if (build({ ...s, examDate: d }, x, 'lessons').fits) examDate = d }
  return { minutes, examDate }
}

const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
/** Lines of at most 75 bytes, as RFC 5545 demands. Never splits a character. */
export function fold(line: string) {
  const out: string[] = []; let cur = ''; let size = 0; const enc = new TextEncoder()
  for (const c of line) { const n = enc.encode(c).length; if (size + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; size = 0 } cur += c; size += n }
  return [...out, cur].join('\r\n ')
}
/** A calendar file. Times have no time zone on purpose: 18:30 means 18:30 where you are. The same day always has the same UID, so a new import updates it. */
export function toIcs(p: Plan, s: PlanSettings, origin: string, stamp: Date) {
  const [h, m] = s.start.split(':').map(Number); const z = (n: number) => String(n).padStart(2, '0'); const day = (d: string) => d.replace(/-/g, ''); const now = `${stamp.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`; const seq = Math.floor(stamp.getTime() / 60_000) % 2_000_000_000
  const ev = (uid: string, lines: string[]) => ['BEGIN:VEVENT', `UID:${uid}@security-plus-academy`, `DTSTAMP:${now}`, `SEQUENCE:${seq}`, ...lines, 'END:VEVENT']
  const at = (d: string, plus: number) => { const t = h * 60 + m + plus; const dd = addDays(d, Math.floor(t / 1440)); const r = t % 1440; return `${day(dd)}T${z(Math.floor(r / 60))}${z(r % 60)}00` }
  const events = p.days.filter((d) => d.minutes > 0).flatMap((d) => ev(d.date, [`DTSTART:${at(d.date, 0)}`, `DTEND:${at(d.date, d.minutes)}`, `SUMMARY:${esc(`Security+: ${d.items.find((i) => i.kind !== 'cards')?.title ?? 'Flashcards'}`)}`, `DESCRIPTION:${esc(d.items.map((i) => `${i.minutes} min: ${i.title}\n${origin}${i.href}`).join('\n\n'))}`, `URL:${origin}/plan`]))
  return [...['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Security+ Academy//Study plan//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Security+ study plan'], ...events, ...ev('exam-day', [`DTSTART;VALUE=DATE:${day(s.examDate)}`, `DTEND;VALUE=DATE:${day(addDays(s.examDate, 1))}`, 'SUMMARY:Security+ exam', 'TRANSP:TRANSPARENT']), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}
