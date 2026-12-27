import { headers } from 'next/headers'
import { OfflineApp } from '@/components/offline'
import { flashcards, lessons, manifest, questions } from '@/lib/server/content'

export const metadata = { title: 'Offline study' }
// Theme and text size come from this browser, because the page also opens without a server. The script is constant and carries the request's nonce.
const LOOK = `try{var l=JSON.parse(localStorage.getItem('look')||'{}'),r=document.documentElement;if(l.theme==='dark'||l.theme==='light')r.dataset.theme=l.theme;if(l.scale>0.5&&l.scale<2)r.style.setProperty('--scale',l.scale)}catch(e){}`
/** Public on purpose: it shows no personal data. What it works with was downloaded by a signed-in user and lives in the browser. */
export default async function Offline() {
  const nonce = (await headers()).get('x-nonce') ?? undefined; const n = (xs: { objective: string }[], d: string) => xs.filter((x) => x.objective[0] === d).length
  return <><script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: LOOK }} /><OfflineApp domains={manifest.domains.map((d) => ({ id: d.id[0], title: d.title, lessons: n(lessons, d.id[0]), questions: n(questions, d.id[0]), cards: n(flashcards, d.id[0]) }))} /></>
}
