// Deterministic grading. Pure functions: same input, same score, no I/O. Rules are described in QUESTION_STANDARDS.md.
import type { Question, Task } from '../content/schema'

export type TaskResponse = Record<string, string | Record<string, string>> | string[]
export type PartResult = { id: string; ok: boolean; given: string | null; accepted: string[] }
export type TaskResult = { id: string; earned: number; possible: number; parts: PartResult[] }

export function gradeQuestion(q: Pick<Question, 'choices'>, selected: string[]): boolean {
  const key = q.choices.filter((c) => c.correct).map((c) => c.id).sort(); const got = [...new Set(selected)].sort()
  return key.length === got.length && key.every((k, i) => k === got[i])
}

const share = (points: number, right: number, total: number) => Math.round((points * Math.max(0, right) * 100) / total) / 100

export function gradeTask(task: Task, response: TaskResponse | undefined): TaskResult {
  const map = (response && !Array.isArray(response) ? response : {}) as Record<string, string | Record<string, string>>
  const list = Array.isArray(response) ? response : []
  let parts: PartResult[] = []; let right = 0; let total = 0
  switch (task.kind) {
    case 'match':
      parts = task.items.map((i) => { const g = typeof map[i.id] === 'string' ? (map[i.id] as string) : null; return { id: i.id, given: g, accepted: i.accept, ok: g !== null && i.accept.includes(g) } })
      break
    case 'table':
      parts = task.rows.flatMap((r) => task.columns.map((c) => {
        const row = map[r.id]; const g = row && typeof row === 'object' ? (row[c.id] ?? null) : null
        return { id: `${r.id}.${c.id}`, given: g, accepted: r.accept[c.id], ok: g !== null && r.accept[c.id].includes(g) }
      }))
      break
    case 'order':
      // Credit is per item in its exact position. An untouched list is not a response, so it earns nothing.
      parts = task.items.map((i, n) => ({ id: i.id, given: list[n] ?? null, accepted: [i.id], ok: list[n] === i.id }))
      break
    case 'select': {
      // Every wrong pick cancels a right one, so ticking everything scores zero.
      const picked = new Set(list); const correct = task.options.filter((o) => o.correct)
      parts = task.options.map((o) => ({ id: o.id, given: picked.has(o.id) ? 'selected' : null, accepted: o.correct ? ['selected'] : [], ok: picked.has(o.id) === !!o.correct }))
      total = correct.length; right = correct.filter((o) => picked.has(o.id)).length - task.options.filter((o) => !o.correct && picked.has(o.id)).length
    }
  }
  if (task.kind !== 'select') { total = parts.length; right = parts.filter((p) => p.ok).length }
  return { id: task.id, earned: share(task.points, right, total), possible: task.points, parts }
}

export function gradePractical(tasks: Task[], responses: Record<string, TaskResponse>) {
  const results = tasks.map((t) => gradeTask(t, responses[t.id]))
  return { results, earned: Math.round(results.reduce((s, r) => s + r.earned, 0) * 100) / 100, possible: results.reduce((s, r) => s + r.possible, 0) }
}
