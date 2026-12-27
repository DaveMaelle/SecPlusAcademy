// Writes corrections that were exported from the content editor into /content, so they become part of the app.
// Usage: npm run corrections -- corrections.json     Then read `git diff`, run `npm test`, and commit.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { isMap, isSeq, parse, parseDocument, stringify } from 'yaml'
import { z } from 'zod'

const File = z.object({ format: z.literal('security-plus-academy/corrections'), version: z.literal(1), items: z.array(z.object({ kind: z.enum(['lesson', 'question', 'practical', 'flashcard', 'acronym']), id: z.string().regex(/^[a-z0-9.-]{1,120}$/), objective: z.string().regex(/^(\d\.\d)?$/), hidden: z.boolean(), source: z.string() })) })
const block = (o: unknown) => stringify([o], { lineWidth: 0 })
/** Replaces, adds or removes one entry of a YAML list and leaves every other line of the file as it is. */
export function putEntry(text: string, id: string, item: unknown | null): string {
  const doc = parseDocument(text); const seq = doc.contents; if (doc.errors.length || !isSeq(seq)) throw new Error('not a list'); const at = seq.items.findIndex((x) => isMap(x) && String(x.get('id')) === id)
  const starts = seq.items.map((x) => text.lastIndexOf('\n', (x as { range: [number, number, number] }).range[0]) + 1); const from = at < 0 ? text.length : starts[at]; const to = at < 0 || at + 1 === starts.length ? text.length : starts[at + 1]
  const before = text.slice(0, from); return `${before && !before.endsWith('\n') ? `${before}\n` : before}${item === null ? '' : block(item)}${text.slice(to)}`
}
export function apply(root: string, json: unknown): string[] {
  const dir = (...p: string[]) => path.join(root, ...p); const log: string[] = []
  const list = (d: string, objective: string) => readdirSync(dir(d)).filter((f) => new RegExp(`^${objective.replace('.', '\\.')}(-[a-z])?\\.yaml$`).test(f)).sort()
  for (const c of File.parse(json).items) {
    if (c.kind === 'lesson' || c.kind === 'practical') {
      const f = c.kind === 'lesson' ? dir('lessons', `${c.id}.md`) : dir('practicals', `${c.id}.yaml`); if (c.hidden) { if (existsSync(f)) rmSync(f); log.push(`removed ${c.id}`); continue }
      writeFileSync(f, c.kind === 'lesson' ? c.source : stringify(parse(c.source), { lineWidth: 0 })); log.push(`wrote ${path.basename(f)}`); continue
    }
    const files = c.kind === 'acronym' ? [dir('acronyms.yaml')] : list(c.kind === 'question' ? 'questions' : 'flashcards', c.objective).map((f) => dir(c.kind === 'question' ? 'questions' : 'flashcards', f)); if (!files.length) throw new Error(`${c.id}: no file for objective ${c.objective}`)
    const f = files.find((x) => (parse(readFileSync(x, 'utf8')) as { id: string }[]).some((e) => e.id === c.id)) ?? files.at(-1)!
    writeFileSync(f, putEntry(readFileSync(f, 'utf8'), c.id, c.hidden ? null : JSON.parse(c.source))); log.push(`${c.hidden ? 'removed' : 'wrote'} ${c.id} in ${path.basename(f)}`)
  }
  return log
}
if (process.argv[1]?.endsWith('apply-corrections.ts')) {
  const f = process.argv[2]; if (!f) { console.error('Usage: npm run corrections -- corrections.json'); process.exit(1) }
  apply(path.resolve(import.meta.dirname, '..', 'content'), JSON.parse(readFileSync(f, 'utf8'))).forEach((l) => console.log(l)); console.log('Now check `git diff`, run `npm test`, and commit.')
}
