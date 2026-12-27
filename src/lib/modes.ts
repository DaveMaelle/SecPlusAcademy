export const MODE_TITLES = { certification: 'Certification simulation', challenge: 'Advanced challenge', domain: 'Domain exam', objective: 'Objective exam', custom: 'Custom exam', weak: 'Weak areas', fresh: 'Fresh questions', marathon: 'Marathon', pbq: 'PBQ set' } as const
/** What the types of question are called on screen. */
export const STYLE_NAMES: Record<string, string> = { definition: 'Definition', comparison: 'Comparison', scenario: 'Scenario', 'best-answer': 'Best answer', 'first-action': 'First action', 'next-action': 'Next action', 'control-selection': 'Choosing a control', 'log-interpretation': 'Reading logs', 'config-interpretation': 'Reading configurations', troubleshooting: 'Troubleshooting', calculation: 'Calculation' }
export const LEVELS = ['', 'Foundational', 'Intermediate', 'Exam-oriented', 'Advanced'] as const
export const CONFIDENCE = [{ v: 1, label: 'Guessing' }, { v: 2, label: 'Fairly sure' }, { v: 3, label: 'Certain' }] as const
