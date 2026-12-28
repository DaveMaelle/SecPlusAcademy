import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/app/globals.css', 'utf8')
const vars = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2].toLowerCase()]))
const block = (start: string) => { const i = css.indexOf(start); expect(i, start).toBeGreaterThan(-1); return css.slice(i, css.indexOf('}', i)) }
const light = vars(block(':root {')); const byDevice = vars(block(':root:not([data-theme="light"]) {')); const byChoice = vars(block(':root[data-theme="dark"] {')); const rack = vars(block('.rack {'))
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

describe('the design system', () => {
  it('has the same dark colors, whether the device or the learner asks for them', () => { expect(Object.keys(byDevice).length).toBeGreaterThan(40); expect(byChoice).toEqual(byDevice) })
  const text: [string, string][] = [...['paper', 'sheet', 'raise', 'wash'].flatMap((s) => [['ink', s], ['soft', s]] as [string, string][]), ['link', 'paper'], ['link', 'sheet'], ['link', 'wash'], ['link', 'raise'], ['link-ink', 'link'], ['act-ink', 'act'], ['act-ink', 'act-up'], ['night-ink', 'night'], ['night-soft', 'night'], ['night-ink', 'night-up'], ['tab-ink', 'tab'], ['right', 'right-wash'], ['wrong', 'wrong-wash'], ['amber', 'amber-wash'], ['ink', 'right-wash'], ['ink', 'wrong-wash'], ['ink', 'amber-wash'], ['right', 'sheet'], ['wrong', 'sheet'], ['wrong', 'paper'], ['amber', 'sheet'], ...[1, 2, 3, 4, 5].map((n) => [`d${n}`, `d${n}-wash`] as [string, string]), ...['one', 'two', 'three', 'four', 'five', 'accent'].map((t) => ['ink', `t-${t}`] as [string, string])]
  for (const [name, t] of [['light', light], ['dark', { ...light, ...byDevice }]] as const) {
    it(`keeps text readable in ${name}: at least 4.5 to 1`, () => { for (const [a, b] of text) expect(contrast(t[a], t[b]), `--${a} on --${b}`).toBeGreaterThanOrEqual(4.5) })
    it(`keeps borders of controls and filled bars visible in ${name}: at least 3 to 1`, () => { for (const [a, b] of [['rule-strong', 'sheet'], ['rule-strong', 'paper'], ['link', 'sheet'], ['m4', 'sheet'], ['m4', 'm1']] as const) expect(contrast(t[a], t[b]), `--${a} on --${b}`).toBeGreaterThanOrEqual(3) })
  }
  it('keeps the patch panel readable on its own dark surface', () => { const r = { ...light, ...rack }; for (const a of ['ink', 'soft']) expect(contrast(r[a], light.night), a).toBeGreaterThanOrEqual(4.5); for (const a of ['m3', 'm4', 'm5', 'amber-lamp']) expect(contrast(r[a], light.night), a).toBeGreaterThanOrEqual(3) })
  it('is used everywhere: no page brings its own colors', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx')); expect(files.length).toBeGreaterThan(50)
    const own = files.flatMap((f) => { const s = readFileSync(`src/${f}`, 'utf8'); return [...s.matchAll(/#[0-9a-f]{6}\b|\b(?:bg|text|border)-(?:red|blue|green|gray|slate|zinc|indigo|violet|purple|orange|yellow|amber|emerald|sky)-\d{2,3}\b/gi)].map((m) => `${f} ${m[0]}`) })
    // The sign keeps its colors in every theme, the rack on the sign-in page is always dark, and a browser bar needs plain values.
    expect(own.filter((x) => !/^(components\/nav\.tsx|components\/door\.tsx|app\/layout\.tsx) /.test(x))).toEqual([])
  })
})
