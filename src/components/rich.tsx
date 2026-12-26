/** Bold, code and italics in short task texts. It runs in the browser, where the full Markdown renderer would be too heavy. */
export function Rich({ children }: { children: string }) {
  return <>{children.split(/(\*\*[^*]+\*\*|`[^`]+`|(?<![\w*])\*[A-Za-z][^*]*[^*\s]\*(?![\w*]))/g).map((s, i) => (i % 2 === 0 ? s : s.startsWith('**') ? <b key={i}>{s.slice(2, -2)}</b> : s.startsWith('`') ? <code key={i} className="rounded-[3px] bg-wash px-1 font-mono text-[0.9em]">{s.slice(1, -1)}</code> : <i key={i}>{s.slice(1, -1)}</i>))}</>
}
