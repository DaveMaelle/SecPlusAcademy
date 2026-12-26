// Search over teaching content. Practice questions and their answers are deliberately not indexed.
export type Doc = { kind: string; title: string; text: string; href: string; objective?: string }
export type Hit = Doc & { score: number; snippet: string }
const SYN: Record<string, string[]> = { mantrap: ['vestibule'], tailgating: ['vestibule', 'piggybacking'], piggybacking: ['tailgating'], '2fa': ['multifactor'], mfa: ['multifactor'], sso: ['single sign-on', 'federation'], federation: ['identity provider', 'saml', 'single sign-on', 'oauth'], decoy: ['honeypot', 'honeynet', 'deception'], cctv: ['video surveillance'], signature: ['non-repudiation'], ztna: ['zero trust'], perimeter: ['zero trust'], login: ['authentication'], permission: ['authorization'], logging: ['accounting'], pir: ['infrared'], camera: ['video surveillance'], downtime: ['availability'], leak: ['confidentiality'], tamper: ['integrity'], logical: ['technical'], administrative: ['managerial'] }
const words = (s: string): string[] => s.toLowerCase().match(/[a-z0-9+]+/g) ?? []
/** True if b can be reached from a with one typo (two for long words). Transpositions count as one. */
export function near(a: string, b: string): boolean {
  const max = a.length > 7 ? 2 : a.length > 3 ? 1 : 0; if (Math.abs(a.length - b.length) > max) return false; if (!max) return a === b
  let p2: number[] = []; let p: number[] = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1) } p2 = p; p = c } return p[b.length] <= max
}
export function search(docs: Doc[], query: string, limit = 40): Hit[] {
  const ts = (words(query) as string[]).filter((w) => !['the', 'and', 'for', 'with', 'what', 'how', 'is', 'of', 'a', 'an', 'to', 'in', 'vs'].includes(w)); if (!ts.length) return []; const out: Hit[] = []
  for (const d of docs) {
    const title = d.title.toLowerCase(); const body = d.text.toLowerCase(); const tw = words(title); let score = 0; let matched = 0; let where = -1
    for (const t of ts) { let s = 0; if (tw.includes(t)) s = 12; else if (tw.some((w) => w.startsWith(t))) s = 8; const i = body.indexOf(t); if (i >= 0) { s += Math.min(4, 1 + body.split(t).length / 3); if (where < 0) where = i } if (!s && t.length > 3 && tw.some((w) => near(t, w))) s = 5
      if (!s) for (const y of SYN[t] ?? []) { if (title.includes(y)) s = Math.max(s, 6); const k = body.indexOf(y); if (k >= 0) { s = Math.max(s, 2); if (where < 0) where = k } } if (!s && t.length > 3 && words(body.slice(0, 6000)).some((w) => near(t, w))) s = 0.6; if (s) matched++; score += s }
    if (!matched || matched < Math.ceil(ts.length / 2)) continue; score *= matched / ts.length; if (title === query.trim().toLowerCase()) score += 20; const from = Math.max(0, where - 60); out.push({ ...d, score, snippet: `${from ? '…' : ''}${d.text.slice(from, from + 190).trim()}…` })
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit)
}
