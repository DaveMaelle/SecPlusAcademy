import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const dir = 'supabase/migrations'; const all = readdirSync(dir).sort().map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n')
/** The latest definition of each function, without comments. */
const functions = new Map([...all.matchAll(/create (?:or replace )?function ([\w.]+)\([\s\S]*?\$\$([\s\S]*?)\$\$/gi)].map((m) => [m[1], m[2].replace(/--.*$/gm, '')]))
const unfiltered = (body: string) => body.split(/;|\bthen\b|\bloop\b|\bbegin\b|\belse\b/i).map((s) => s.trim()).filter((s) => /^(update|delete\s+from)\b/i.test(s) && !/\bwhere\b/i.test(s))

it('finds the functions', () => { expect(functions.size).toBeGreaterThan(12); expect(functions.has('public.sync_content')).toBe(true) })
it('recognizes the mistake that broke publishing on hosted Supabase', () => { expect(unfiltered('begin update public.lessons set retired = true; delete from public.x; update public.y set a = 1 where b; end')).toHaveLength(2) })
it('never updates or deletes without WHERE, which hosted Supabase refuses in API requests', () => { for (const [name, body] of functions) expect(unfiltered(body), name).toEqual([]) })
