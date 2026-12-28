import { cookies } from 'next/headers'
import { Frame } from '@/components/frame'
import { OfflineSync } from '@/components/offline-sync'
import { OwnerContext } from '@/components/owner'
import { ThemeTag } from '@/components/theme'
import { TutorContext } from '@/components/tutor'
import { tutorConfig } from '@/lib/server/claude'
import { correctionsAvailable } from '@/lib/server/corrections'
import { isOwner, requireUser } from '@/lib/server/session'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { prefs, content, name, email } = await requireUser(); const owner = await isOwner(); const theme = prefs.theme === 'system' ? '' : prefs.theme; const folded = (await cookies()).get('rail')?.value === '1'
  return <><Look theme={theme} scale={prefs.text_scale / 100} /><a href="#main" className="btn sr-only z-40 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
    <Frame owner={owner} folded={folded} big={prefs.text_scale > 115} theme={prefs.theme} name={name} email={email}>
      {content === 'behind' && <p role="status" className="panel mb-6 !border-amber !bg-amber-wash">The lessons on screen are newer than the copy in the database, and publishing them failed. Reading works, but new questions may not save. Reload to try again.</p>}<OfflineSync theme={theme} scale={prefs.text_scale / 100} /><OwnerContext value={owner}><TutorContext value={owner && !('missing' in tutorConfig()) && correctionsAvailable()}>{children}</TutorContext></OwnerContext></Frame></>
}
/** Applies the saved theme and text size in the first HTML that arrives, so nothing flashes. */
const Look = ({ theme, scale }: { theme: string; scale: number }) => { const vars = `:root{--scale:${scale}}`; return <><style>{vars}</style>{theme && <ThemeTag theme={theme} />}</> }
