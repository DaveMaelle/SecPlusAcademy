// The readiness assessment: several independent indicators, each with an open target, and a category that follows from fixed rules.
// It is deliberately not one score, and it never predicts the result of the real exam.
export type Answer = { question: string; domain: string; difficulty: number; correct: boolean; confidence: number | null; at: number; exam: string | null; misconception: string }
export type ReadinessInput = {
  objectives: { id: string; lessons: number; finished: number }[]; topics: { total: number; seen: number }
  answers: Answer[] // oldest first
  exams: { id: string; title: string; questions: number; minutes: number | null; share: number; at: number }[]
  practicals: { id: string; kind: string; share: number; hints: number; at: number }[] // without guided attempts
  explained: number; domains: string[]; misconceptions: Record<string, string>; now: number
}
export const R = {
  examShare: 0.85, exams: 3, examQuestions: 40, freshShare: 0.8, minutesPerQuestion: 1.5, examDays: 60, domainShare: 0.8, domainAnswers: 40, answerDays: 60, pbqShare: 0.8, pbqs: 10, labs: 10, labShare: 0.8,
  hardShare: 0.75, hardAnswers: 60, topicShare: 0.95, keptShare: 0.85, kept: 30, keptDays: 3, repeated: 3, repeatedDays: 30, repeatedAnswers: 100, certainShare: 0.9, certain: 30, explained: 14, others: 5,
  approaching: { objectives: 25, exam: 0.75, domain: 0.7 }, developing: { objectives: 10, questions: 200 },
}
export type Status = 'met' | 'not yet' | 'no data'
export type Indicator = { id: string; main: boolean; title: string; value: string; target: string; status: Status; next: string; href: string }
export type Condition = { text: string; done: boolean }
export const CATEGORIES = ['Early preparation', 'Developing', 'Approaching readiness', 'Practice targets achieved'] as const
export type Readiness = { category: (typeof CATEGORIES)[number]; indicators: Indicator[]; reached: Condition[]; next: { category: string; conditions: Condition[] } | null; freshExams: { id: string; title: string; share: number; at: number; fresh: number }[] }
const DAY = 86_400_000; const pc = (n: number) => `${Math.floor(n * 100 + 1e-9)}%` // rounded down, so that 84.6% never looks like a reached 85%

export function readiness(x: ReadinessInput): Readiness {
  const since = (d: number) => x.now - d * DAY; const share = (a: { correct: boolean }[]) => a.filter((q) => q.correct).length / a.length
  const seen = new Set<string>(); const first: Answer[] = []; const kept: Answer[] = []; const lastSeen = new Map<string, Answer>(); const freshIn = new Map<string, { n: number; fresh: number }>()
  for (const a of x.answers) {
    if (a.exam) { const e = freshIn.get(a.exam) ?? { n: 0, fresh: 0 }; e.n++; if (!seen.has(a.question)) e.fresh++; freshIn.set(a.exam, e) }
    if (!seen.has(a.question)) first.push(a); const p = lastSeen.get(a.question); if (p?.correct && a.at - p.at >= R.keptDays * DAY) kept.push(a); seen.add(a.question); lastSeen.set(a.question, a)
  }
  const studied = x.objectives.filter((o) => o.lessons > 0 && o.finished >= o.lessons).length; const all = x.objectives.length
  const freshExams = x.exams.filter((e) => e.questions >= R.examQuestions && e.minutes !== null && e.minutes <= e.questions * R.minutesPerQuestion && e.at >= since(R.examDays)).map((e) => { const f = freshIn.get(e.id); return { id: e.id, title: e.title, share: e.share, at: e.at, fresh: f ? f.fresh / f.n : 0 } }).filter((e) => e.fresh >= R.freshShare)
  const good = freshExams.filter((e) => e.share >= R.examShare).length; const best = Math.max(0, ...freshExams.map((e) => e.share))
  const recent = first.filter((a) => a.at >= since(R.answerDays)); const byDomain = x.domains.map((d) => { const a = recent.filter((q) => q.domain === d); return { d, n: a.length, share: a.length ? share(a) : 0 } }); const thin = byDomain.filter((d) => d.n < R.domainAnswers); const weakest = [...byDomain].sort((a, b) => a.share - b.share)[0]
  const latest = (kind: string) => { const m = new Map<string, (typeof x.practicals)[number]>(); for (const p of [...x.practicals].sort((a, b) => a.at - b.at)) if (p.kind === kind && !p.hints) m.set(p.id, p); return [...m.values()] }
  const pbq = latest('pbq'); const pbqShare = pbq.length ? pbq.reduce((s, p) => s + p.share, 0) / pbq.length : 0; const labs = latest('lab').filter((p) => p.share >= R.labShare).length
  const hard = recent.filter((a) => a.difficulty >= 3); const certain = recent.filter((a) => a.confidence === 3); const wrong = new Map<string, number>(); for (const a of x.answers) if (!a.correct && a.at >= since(R.repeatedDays)) wrong.set(a.misconception, (wrong.get(a.misconception) ?? 0) + 1); const repeated = [...wrong].filter(([, n]) => n >= R.repeated).sort((a, b) => b[1] - a[1]); const inWindow = x.answers.filter((a) => a.at >= since(R.repeatedDays)).length
  const st = (enough: boolean, ok: boolean, any: boolean): Status => (!any ? 'no data' : enough && ok ? 'met' : 'not yet')
  const indicators: Indicator[] = [
    { id: 'objectives', main: true, title: 'All objectives studied', value: `${studied} of ${all}`, target: `${all} of ${all}, with every lesson finished`, status: st(true, studied === all, x.objectives.some((o) => o.finished)), next: 'Finish the next lesson.', href: '/curriculum' },
    { id: 'exams', main: true, title: 'Fresh, timed exams', value: freshExams.length ? `${good} of ${freshExams.length} at ${pc(R.examShare)} or more, best ${pc(best)}` : 'None yet', target: `${R.exams} exams with at least ${R.examQuestions} questions, mostly never seen before, at ${pc(R.examShare)} or more, within ${R.examDays} days`, status: st(true, good >= R.exams, freshExams.length > 0), next: 'Take a certification simulation.', href: '/exams' },
    { id: 'domains', main: true, title: 'Every domain on its own', value: recent.length ? byDomain.map((d) => `D${d.d[0]} ${d.n ? pc(d.share) : 'none'}`).join(', ') : 'None yet', target: `${pc(R.domainShare)} on the first try in each domain, from at least ${R.domainAnswers} questions`, status: st(!thin.length, byDomain.every((d) => d.share >= R.domainShare), recent.length > 0), next: thin.length === x.domains.length ? 'Answer more questions in every domain.' : thin.length ? `Answer more questions in Domain ${thin.map((d) => d.d[0]).join(', ')}.` : `Practice Domain ${weakest?.d[0]}, your weakest one.`, href: `/exams?domain=${(thin[0] ?? weakest)?.d[0] ?? 1}&n=20#own` },
    { id: 'pbqs', main: true, title: 'Performance-based questions', value: pbq.length ? `${pc(pbqShare)} on ${pbq.length} PBQ${pbq.length === 1 ? '' : 's'}` : 'None yet', target: `${pc(R.pbqShare)} on at least ${R.pbqs}, without hints`, status: st(pbq.length >= R.pbqs, pbqShare >= R.pbqShare, pbq.length > 0), next: 'Solve a PBQ without hints.', href: '/labs' },
    { id: 'topics', main: false, title: 'No gaps in the curriculum', value: `${x.topics.seen} of ${x.topics.total} topics`, target: `${pc(R.topicShare)} opened or practiced`, status: st(true, x.topics.seen >= x.topics.total * R.topicShare, x.topics.seen > 0), next: 'Look for empty fields on the dashboard.', href: '/coverage' },
    { id: 'hard', main: false, title: 'Difficult scenarios', value: hard.length ? `${pc(share(hard))} of ${hard.length}` : 'None yet', target: `${pc(R.hardShare)} on the first try at levels 3 and 4, from at least ${R.hardAnswers} questions`, status: st(hard.length >= R.hardAnswers, !!hard.length && share(hard) >= R.hardShare, hard.length > 0), next: 'Take the advanced challenge.', href: '/exams' },
    { id: 'labs', main: false, title: 'Labs', value: `${labs} solved`, target: `${R.labs} labs with ${pc(R.labShare)} or more, without hints`, status: st(true, labs >= R.labs, latest('lab').length > 0), next: 'Repeat a lab in independent mode.', href: '/labs' },
    { id: 'kept', main: false, title: 'Knowledge that lasts', value: kept.length ? `${pc(share(kept))} of ${kept.length}` : 'None yet', target: `${pc(R.keptShare)} right again after ${R.keptDays} days or more, from at least ${R.kept} questions`, status: st(kept.length >= R.kept, !!kept.length && share(kept) >= R.keptShare, kept.length > 0), next: 'Repeat questions after a few days.', href: '/practice?pick=weak&n=10' },
    { id: 'misconceptions', main: false, title: 'No repeated misconceptions', value: inWindow < R.repeatedAnswers ? `${repeated.length} so far, from ${inWindow} answers` : repeated.length ? `${repeated.length}: ${repeated.slice(0, 2).map(([m, n]) => `${x.misconceptions[m] ?? m} (${n} times)`).join('; ')}` : 'None', target: `None that led to ${R.repeated} wrong answers within ${R.repeatedDays} days, from at least ${R.repeatedAnswers} answers`, status: st(inWindow >= R.repeatedAnswers, !repeated.length, inWindow > 0), next: 'Work through your mistake notebook.', href: '/mistakes' },
    { id: 'calibration', main: false, title: 'Certain means right', value: certain.length ? `${pc(share(certain))} of ${certain.length}` : 'None yet', target: `${pc(R.certainShare)} of the answers that you marked as certain, from at least ${R.certain}`, status: st(certain.length >= R.certain, !!certain.length && share(certain) >= R.certainShare, certain.length > 0), next: 'Always mark how sure you are.', href: '/practice' },
    { id: 'explained', main: false, title: 'Explain it yourself', value: `${x.explained} of ${all} objectives`, target: `${R.explained} objectives with a teach-back that covers every point of the checklist (your own judgment)`, status: st(true, x.explained >= R.explained, x.explained > 0), next: 'Do the teach-back at the end of a lesson.', href: '/curriculum' },
  ]
  const others = indicators.filter((i) => !i.main && i.status === 'met').length; const a = R.approaching; const d = R.developing
  const steps: Condition[][] = [[],
    [{ text: `${d.objectives} objectives studied`, done: studied >= d.objectives }, { text: `${d.questions} different questions answered`, done: seen.size >= d.questions }],
    [{ text: `${a.objectives} of ${all} objectives studied`, done: studied >= a.objectives }, { text: `One fresh, timed exam with ${pc(a.exam)} or more`, done: best >= a.exam }, { text: `${pc(a.domain)} or more in every domain, from at least ${R.domainAnswers} questions each`, done: !thin.length && byDomain.every((q) => q.share >= a.domain) }],
    [...indicators.filter((i) => i.main).map((i) => ({ text: `${i.title}: ${i.target}`, done: i.status === 'met' })), { text: `${R.others} of the ${indicators.filter((i) => !i.main).length} other targets`, done: others >= R.others }],
  ]
  let level = 0; while (level < 3 && steps[level + 1].every((c) => c.done)) level++
  return { category: CATEGORIES[level], indicators, reached: steps[level], next: level < 3 ? { category: CATEGORIES[level + 1], conditions: steps[level + 1] } : null, freshExams }
}
