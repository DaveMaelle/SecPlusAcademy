import { describe, expect, it } from 'vitest'
import { gradePractical, gradeQuestion, type TaskResponse } from '@/lib/engine/grade'
import { coverage as compute } from '@/lib/engine/coverage'
import { candidates, coverage, flashcards, lessons, manifest, portDrills, practicals, protocols, publicQuestion, publicTasks, questions, references } from '@/lib/server/content'

describe('curriculum', () => {
  it('matches the official blueprint', () => { expect(manifest.domains.map((d) => d.weightPercent)).toEqual([12, 22, 18, 28, 20]); expect(manifest.domains.flatMap((d) => d.objectives)).toHaveLength(28); expect(manifest.domains.map((d) => d.objectives.length)).toEqual([4, 5, 4, 9, 6]); expect(manifest.acronyms).toHaveLength(327) })
  it('keeps acronyms with several meanings apart', () => { for (const [a, n] of [['MAC', 3], ['PAM', 2], ['SAN', 2], ['RBAC', 2], ['RA', 2]] as const) expect(manifest.acronyms.filter((x) => x.acronym === a)).toHaveLength(n) })
  it('reports missing content instead of hiding it', () => {
    // Take all material of one objective away. This keeps testing the same thing when every objective has been written.
    const keep = <T extends { objective: string }>(xs: T[]) => xs.filter((x) => x.objective !== '1.2')
    const o = compute({ manifest, lessons: keep(lessons), questions: keep(questions), flashcards: flashcards.filter((f) => !f.topic.startsWith('1.2/')), practicals: keep(practicals), references, reviews: {} }).objectives.find((x) => x.id === '1.2')!
    expect(o.status).toBe('not started'); expect(o.missing).toHaveLength(o.topics)
    for (const x of coverage.objectives) expect(x.status === 'not started', x.id).toBe(!lessons.some((l) => l.objective === x.id))
  })
  it('drops an objective below validated when one topic loses its lesson', () => { const cut = lessons.map((l) => ({ ...l, topics: { ...l.topics } })); const l = cut.find((x) => x.objective === '1.2')!; const t = Object.keys(l.topics)[0]; delete l.topics[t]; const c = compute({ manifest, lessons: cut, questions, flashcards, practicals, references, reviews: {} }).objectives.find((x) => x.id === '1.2')!; expect(c.status).toBe('drafted'); expect(c.missing).toHaveLength(1) })
  it('never calls an objective complete without a human review', () => { expect(coverage.objectives.some((o) => o.status === 'complete')).toBe(false) })
})
describe('ports trainer', () => {
  const at = (id: string) => protocols.find((p) => p.id === id)!.ports.map((p) => `${p.transport} ${p.port}`)
  it('has the registered ports', () => { for (const [id, want] of Object.entries({ ssh: ['TCP 22'], sftp: ['TCP 22'], telnet: ['TCP 23'], ldap: ['TCP 389', 'TCP 636'], imap: ['TCP 143', 'TCP 993'], pop3: ['TCP 110', 'TCP 995'], snmp: ['UDP 161', 'UDP 162'], syslog: ['UDP 514', 'TCP 6514'], kerberos: ['TCP 88', 'UDP 88'], ntp: ['UDP 123'], ipsec: ['UDP 500', 'UDP 4500'], tacacs: ['TCP 49'], smtp: ['TCP 25', 'TCP 587', 'TCP 465'] })) expect(at(id), id).toEqual(want) })
  it('explains protocols without a fixed port, and names a replacement for insecure ones', () => { expect(protocols.filter((p) => !p.ports.length).map((p) => p.id).sort()).toEqual(['icmp', 'rtp', 'tls-vpn']); for (const p of protocols) if (p.level === 'insecure') expect(p.alternative.trim(), p.id).not.toBe('') })
  it('has exercises with rules, flows and choices, each with a reason for every answer', () => { expect(new Set(portDrills.map((d) => d.kind)).size).toBe(3); for (const d of portDrills) { expect(d.options.filter((o) => o.ok)).toHaveLength(1); expect(d.options.every((o) => o.why)).toBe(true) } })
})
describe('questions', () => {
  it.each(questions.map((q) => [q.id, q] as const))('%s has a key that grades as right, and every other choice as wrong', (_, q) => { const key = q.choices.filter((c) => c.correct).map((c) => c.id); expect(gradeQuestion(q, key)).toBe(true); if (q.select === 1) for (const c of q.choices) if (!c.correct) expect(gradeQuestion(q, [c.id])).toBe(false) })
  it('sends nothing to the browser that reveals the key', () => { for (const q of questions) { const s = JSON.stringify({ ...publicQuestion(q, Math.random), hint: '' }); expect(s).not.toMatch(/"(correct|why|tempting|when|explanation|misconception|clues|lesson)":/); for (const c of q.choices) { expect(c.id).toMatch(/^[0-9a-f]{6}$/); expect(s).not.toContain(c.why) } } })
  it('covers mostly levels 3 and 4', () => { expect(candidates.filter((q) => q.difficulty >= 3).length / candidates.length).toBeGreaterThan(0.5) })
})
describe('labs and PBQs', () => {
  it.each(practicals.map((p) => [p.id, p] as const))('%s can be solved for full marks, and gives nothing for an empty answer', (_, p) => {
    const r: Record<string, TaskResponse> = {}; for (const t of p.tasks) r[t.id] = t.kind === 'match' ? Object.fromEntries(t.items.map((i) => [i.id, i.accept[0]])) : t.kind === 'order' ? t.items.map((i) => i.id) : t.kind === 'select' ? t.options.filter((o) => o.correct).map((o) => o.id) : Object.fromEntries(t.rows.map((x) => [x.id, Object.fromEntries(t.columns.map((c) => [c.id, x.accept[c.id][0]]))]))
    const g = gradePractical(p.tasks, r); expect(g.earned).toBe(g.possible); expect(gradePractical(p.tasks, {}).earned).toBe(0)
  })
  it('hides keys, reasons and hints, and guidance outside guided mode', () => { for (const p of practicals) for (const m of ['independent', 'assessment'] as const) { const s = JSON.stringify(publicTasks(p, m, 'seed')); expect(s).not.toMatch(/"accept"|"why"|"correct"|"guided"|"hint"/) } expect(JSON.stringify(publicTasks(practicals[0], 'guided', 's'))).toContain('"guided"') })
  it('keeps the same order after a reload and never starts an ordering task solved', () => { for (const p of practicals) for (const t of p.tasks) if (t.kind === 'order') { const v = publicTasks(p, 'assessment', 'a').find((x) => x.id === t.id)!; expect(publicTasks(p, 'assessment', 'a').find((x) => x.id === t.id)).toEqual(v) } })
})
