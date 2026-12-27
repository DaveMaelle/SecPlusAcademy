import { z } from 'zod'

const slug = z.string().regex(/^[a-z0-9.-]+$/)
export const Reference = z.object({
  id: slug, title: z.string(), publisher: z.string(), url: z.url(), published: z.string().optional(),
  verification: z.enum(['verified', 'unverified']), verified_on: z.string().optional(),
}).strict()

export const Check = z.discriminatedUnion('type', [
  z.object({ type: z.literal('choice'), kind: z.enum(['recall', 'concept', 'compare', 'scenario', 'apply']), prompt: z.string(),
    choices: z.array(z.object({ text: z.string(), ok: z.boolean().default(false), why: z.string() }).strict()).min(3) }).strict(),
  z.object({ type: z.literal('open'), kind: z.enum(['recall', 'concept', 'compare', 'scenario', 'apply']), prompt: z.string(), answer: z.string() }).strict(),
  z.object({ type: z.literal('teach'), id: slug, prompt: z.string(), model: z.string(), checklist: z.array(z.string()).min(4) }).strict(),
])

export const LessonMeta = z.object({
  id: slug, objective: z.string().regex(/^\d\.\d$/), title: z.string(), order: z.number().int(), minutes: z.number().int(),
  goals: z.array(z.string()).min(3), topics: z.record(z.string(), z.string()), related: z.array(slug).default([]), references: z.array(slug).min(2),
}).strict()

const Pt = z.tuple([z.number(), z.number()])
export const Diagram = z.object({
  id: slug, title: z.string(), alt: z.string().min(40), width: z.number(), height: z.number(),
  zones: z.array(z.object({ id: slug, label: z.string(), x: z.number(), y: z.number(), w: z.number(), h: z.number(), tone: z.string().default('muted') }).strict()).default([]),
  nodes: z.array(z.object({ id: slug, label: z.string(), sub: z.string().optional(), x: z.number(), y: z.number(), w: z.number(), h: z.number(), tone: z.string().default('plain') }).strict()),
  edges: z.array(z.object({ id: slug, from: slug, to: slug, label: z.string().optional(), dashed: z.boolean().default(false), both: z.boolean().default(false), via: z.array(Pt).default([]), labelAt: Pt.optional() }).strict()).default([]),
  steps: z.array(z.object({ title: z.string(), text: z.string(), show: z.array(slug) }).strict()).default([]),
}).strict()

export const STYLES = ['definition', 'comparison', 'scenario', 'best-answer', 'first-action', 'next-action', 'control-selection', 'log-interpretation', 'config-interpretation', 'troubleshooting', 'calculation'] as const
export const Question = z.object({
  id: slug, topics: z.array(z.string()).min(1), lesson: z.string().regex(/^[a-z0-9.-]+#[a-z0-9-]+$/), style: z.enum(STYLES),
  difficulty: z.number().int().min(1).max(4), seconds: z.number().int().min(15), scenario: z.string().optional(), stem: z.string(), select: z.number().int().min(1).default(1),
  choices: z.array(z.object({ id: z.string().regex(/^[a-f]$/), text: z.string(), correct: z.boolean().default(false), why: z.string().min(30),
    tempting: z.string().min(15).optional(), when: z.string().min(15).optional() }).strict()).min(4).max(6),
  explanation: z.string().min(120), clues: z.array(z.string()).min(1), misconception: slug, refs: z.array(slug).min(1),
}).strict()

export const Flashcard = z.object({ id: slug, topic: z.string(), kind: z.enum(['definition', 'comparison', 'scenario', 'cloze', 'acronym']), front: z.string(), back: z.string() }).strict()

const opt = z.object({ id: slug, label: z.string() }).strict()
const base = { id: slug, title: z.string(), instructions: z.string(), guided: z.string(), hint: z.string(), points: z.number().int().min(1) }
export const Task = z.discriminatedUnion('kind', [
  // Each item goes to one of the options. `accept` lists every defensible answer.
  z.object({ kind: z.literal('match'), ...base, options: z.array(opt).min(2), items: z.array(z.object({ id: slug, text: z.string(), accept: z.array(slug).min(1), why: z.string() }).strict()).min(3) }).strict(),
  z.object({ kind: z.literal('order'), ...base, items: z.array(z.object({ id: slug, text: z.string(), why: z.string() }).strict()).min(3) }).strict(),
  z.object({ kind: z.literal('table'), ...base, rowHeader: z.string(), columns: z.array(z.object({ id: slug, label: z.string(), options: z.array(opt).min(2) }).strict()).min(1),
    rows: z.array(z.object({ id: slug, label: z.string(), accept: z.record(z.string(), z.array(slug).min(1)), why: z.string() }).strict()).min(2) }).strict(),
  z.object({ kind: z.literal('select'), ...base, choose: z.number().int().min(1), options: z.array(z.object({ id: slug, text: z.string(), correct: z.boolean().default(false), why: z.string() }).strict()).min(3) }).strict(),
])
export const Practical = z.object({
  id: slug, kind: z.enum(['pbq', 'lab']), objective: z.string(), title: z.string(), topics: z.array(z.string()).min(1), difficulty: z.number().int().min(1).max(4), minutes: z.number().int(),
  goals: z.array(z.string()).min(2), scenario: z.string(), diagram: slug.optional(),
  evidence: z.array(z.discriminatedUnion('type', [
    z.object({ type: z.literal('table'), title: z.string(), columns: z.array(z.string()), rows: z.array(z.array(z.string())) }).strict(),
    z.object({ type: z.literal('log'), title: z.string(), body: z.string() }).strict(),
    z.object({ type: z.literal('text'), title: z.string(), body: z.string() }).strict(),
  ])).default([]),
  tasks: z.array(Task).min(2), solution: z.string(), mistakes: z.array(z.string()).min(2), lessons: z.array(slug).min(1),
}).strict()

export const AcronymEntry = z.object({
  id: slug, definition: z.string(), purpose: z.string(), how: z.string(), uses: z.string(), security: z.string(), related: z.array(z.string()), objectives: z.array(z.string()), scenario: z.string(), confused: z.string(),
}).strict()
/** A protocol in the ports trainer. `ports` is empty when there is no fixed port, and then `note` must say why. */
export const Protocol = z.object({
  id: slug, name: z.string(), full: z.string(), group: z.enum(['web', 'files', 'mail', 'remote', 'name', 'dir', 'mgmt', 'vpn', 'voice', 'data']),
  ports: z.array(z.object({ port: z.string().regex(/^\d+$/), transport: z.enum(['TCP', 'UDP']), note: z.string().optional() }).strict()), level: z.enum(['secure', 'insecure', 'depends']),
  protection: z.string(), purpose: z.string(), alternative: z.string(), use: z.string(), risk: z.string(), firewall: z.string(), exam: z.string(), ccna: z.string().optional(), note: z.string().optional(),
}).strict()
export const PortDrill = z.object({
  id: slug, kind: z.enum(['rule', 'flow', 'choice']), title: z.string(), prompt: z.string(), log: z.string().optional(),
  options: z.array(z.object({ text: z.string(), ok: z.boolean().optional(), why: z.string().min(20) }).strict()).min(3),
}).strict()
export const TermNote = z.object({ where: z.string(), official: z.string(), note: z.string() }).strict()
export const Misconception = z.object({ id: slug, label: z.string(), remedy: z.string(), lesson: z.string() }).strict()

export type Reference = z.infer<typeof Reference>; export type Check = z.infer<typeof Check>; export type LessonMeta = z.infer<typeof LessonMeta>
export type Diagram = z.infer<typeof Diagram>; export type Question = z.infer<typeof Question> & { objective: string; hash: string }
export type Flashcard = z.infer<typeof Flashcard> & { objective: string; hash: string }; export type Task = z.infer<typeof Task>
export type Practical = z.infer<typeof Practical> & { hash: string }; export type AcronymEntry = z.infer<typeof AcronymEntry>
export type Protocol = z.infer<typeof Protocol>; export type PortDrill = z.infer<typeof PortDrill>
export type TermNote = z.infer<typeof TermNote>; export type Misconception = z.infer<typeof Misconception>
export type Lesson = LessonMeta & { body: string; sections: { anchor: string; title: string; words: number }[]; checks: Check[]; words: number; hash: string; revision: number }
export type Topic = { id: string; number: string; title: string; officialText: string; markerDepth: number; depth: number; pdfPage: number; children: Topic[] }
export type Objective = { id: string; domain: string; title: string; pdfPage: number; topics: Topic[] }
export type Manifest = {
  source: { title: string; version: string; exam: string; pages: number; sha256: string }; exam: { maxQuestions: number; minutes: number }
  counts: { domains: number; objectives: number; topics: number; acronyms: number }
  domains: { id: string; title: string; weightPercent: number; pdfPage: number; objectives: Objective[] }[]
  acronyms: { id: string; acronym: string; officialExpansion: string; pdfPage: number }[]
}
export type Status = 'not started' | 'drafted' | 'implemented' | 'validated' | 'complete'
