// Shared by the server and the browser: what the tutor can do, and at which level.
export const LEVELS = { beginner: 'Complete beginner', exam: 'Security+ exam', deep: 'Technical deep dive', engineer: 'Professional engineer' } as const
export type Level = keyof typeof LEVELS
/** `text`: what to type. No `text` means that the learner has nothing to add. `page` modes start from a lesson, question or lab, not from the tutor page. */
export const MODES = {
  ask: { label: 'Answer a question', text: 'Your question' },
  scratch: { label: 'Teach me from scratch', text: 'What do you want to learn?' },
  different: { label: 'Explain it differently', text: 'What was not clear?' },
  analogy: { label: 'Explain it with an analogy', text: 'Which idea?' },
  bridge: { label: 'Relate it to networking and AWS', text: 'Which idea?' },
  compare: { label: 'Compare technologies', text: 'What should be compared? For example: IDS and IPS' },
  before: { label: 'What should I learn first?', text: 'What are you trying to understand?' },
  socratic: { label: 'Lead me with questions', text: 'Which topic?' },
  oral: { label: 'Oral exam', text: 'Which topic?' },
  quiz: { label: 'Write practice questions', text: 'Which topic?' },
  revise: { label: 'Plan a revision session', text: 'How much time do you have, and is there anything to include?' },
  wrong: { label: 'Why was my answer wrong?', text: 'What was your reasoning?', page: true },
  lab: { label: 'Guide me through this lab', text: 'Where are you stuck?', page: true },
  teach: { label: 'Check my explanation', text: 'Your explanation', page: true },
} as const satisfies Record<string, { label: string; text: string; page?: boolean }>
export type Mode = keyof typeof MODES
export type Ref = { kind: 'section'; lesson: string; anchor: string } | { kind: 'question'; id: string } | { kind: 'practical'; id: string } | { kind: 'teach'; lesson: string; prompt: string }
export const CRITERIA = ['Technical accuracy', 'Completeness', 'Understanding of the mechanism', 'Correct terminology', 'Telling related concepts apart', 'Applying the concept', 'Nothing important missing', 'Free of misconceptions'] as const
export type Marks = { summary: string; criteria: { name: string; rating: 'good' | 'partly' | 'missing'; comment: string }[]; missing: string[]; misconceptions: string[]; next: string }
export type QuizItem = { scenario: string; stem: string; choices: { text: string; correct: boolean; why: string; tempting: string; when: string }[]; explanation: string; clues: string[]; misconception: string; section: number }
export type Source = { n: number; title: string; href: string }
export type Reply = { error: string; reason?: 'off' | 'limit' | 'exam' | 'failed' } | { text?: string; quiz?: { items: QuizItem[]; objective: string }; marks?: Marks; sources: Source[]; conversation: string | null; cut: boolean; spent: number; limit: number }
