// Finds the course sections that fit a question written in ordinary words. BM25 with extra weight for headings, no model and no network.
const STOP = new Set('a about after all also an and any are as at be been before but by can could did do does each for from had has have how i if in into is it its just like me more most much my no not of on one only or other our out over same should so some such than that the their them then there these they this those to two up us use used uses using very was we were what when where which while who why will with would you your explain mean means difference between tell please understand question answer example examples work works lesson summary'.split(' '))
const stem = (w: string) => (w.length > 4 ? w.replace(/(ations|ation|ators|ator|ings|ing|ies|ied|ers|er|ed|es|s)$/, '') : w.length > 3 ? w.replace(/s$/, '') : w)
export const terms = (s: string) => (s.toLowerCase().replace(/[‘’']/g, '').match(/[a-z0-9]+(?:[.+/-][a-z0-9]+)*/g) ?? []).flatMap((w) => (/[./-]/.test(w) ? [w, ...w.split(/[./-]/)] : [w])).filter((w) => w.length > 1 && !STOP.has(w)).map(stem)
export type Entry<T> = { item: T; heads: string; text: string }
export function retriever<T>(entries: Entry<T>[]) {
  const docs = entries.map((e) => { const tf = new Map<string, number>(); for (const t of terms(e.text)) tf.set(t, (tf.get(t) ?? 0) + 1); const heads = new Set(terms(e.heads)); for (const t of heads) tf.set(t, (tf.get(t) ?? 0) + 4); return { item: e.item, tf, heads, len: [...tf.values()].reduce((a, b) => a + b, 0) } })
  const df = new Map<string, number>(); for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1); const avg = docs.reduce((s, d) => s + d.len, 0) / Math.max(1, docs.length); const idf = (t: string) => Math.log(1 + (docs.length - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5))
  /** `boost` can favor some items, such as those of the lesson that is open. */
  return (query: string, max: number, boost: (item: T) => number = () => 1): T[] => {
    const q = [...new Set(terms(query))].filter((t) => df.has(t)); if (!q.length) return []
    return docs.map((d) => ({ item: d.item, s: boost(d.item) * q.reduce((s, t) => { const f = d.tf.get(t); return f ? s + (idf(t) * f * 2.4) / (f + 1.4 * (0.35 + (0.65 * d.len) / avg)) : s }, 0) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, max).map((x) => x.item)
  }
}
