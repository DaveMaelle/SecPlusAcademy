// Shows what a correction changes. Every kind of content is turned into lines first, so one comparison works for all.
export type Line = { kind: 'same' | 'old' | 'new'; text: string }
/** Longest common subsequence over lines. Lessons have a few hundred lines, so the simple table is fast enough. */
export function lineDiff(a: string[], b: string[]): Line[] {
  let s = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++; let e = 0; while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++
  const x = a.slice(s, a.length - e); const y = b.slice(s, b.length - e); const t = Array.from({ length: x.length + 1 }, () => new Uint32Array(y.length + 1))
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) t[i][j] = x[i] === y[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const mid: Line[] = []; let i = 0; let j = 0
  while (i < x.length || j < y.length) { if (i < x.length && j < y.length && x[i] === y[j]) { mid.push({ kind: 'same', text: x[i] }); i++; j++ } else if (i < x.length && (j >= y.length || t[i + 1][j] >= t[i][j + 1])) mid.push({ kind: 'old', text: x[i++] }); else mid.push({ kind: 'new', text: y[j++] }) }
  const same = (l: string[]): Line[] => l.map((text) => ({ kind: 'same', text })); return [...same(a.slice(0, s)), ...mid, ...same(a.slice(a.length - e))]
}
/** Only the changed lines, with one unchanged line around them. */
export const changesOnly = (d: Line[]) => d.filter((l, i) => l.kind !== 'same' || d[i - 1]?.kind === 'new' || d[i - 1]?.kind === 'old' || d[i + 1]?.kind === 'new' || d[i + 1]?.kind === 'old')
/** An object as "name: value" lines. List entries with an id are named by it, so inserting one does not shift the rest. */
export function flatten(v: unknown, name = ''): string[] {
  if (Array.isArray(v)) return v.flatMap((x, i) => flatten(x, `${name} ${(x as { id?: string } | null)?.id ?? i + 1}`.trim()))
  if (v && typeof v === 'object') return Object.entries(v).filter(([k]) => k !== 'id' || !name).flatMap(([k, x]) => flatten(x, name ? `${name}, ${k}` : k)); return v === undefined || v === '' || v === false ? [] : [`${name}: ${v}`]
}
