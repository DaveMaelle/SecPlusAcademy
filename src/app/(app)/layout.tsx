import { Nav } from '@/components/nav'
import { OfflineSync } from '@/components/offline-sync'
import { OwnerContext } from '@/components/owner'
import { TutorContext } from '@/components/tutor'
import { tutorConfig } from '@/lib/server/claude'
import { correctionsAvailable } from '@/lib/server/corrections'
import { isOwner, requireUser } from '@/lib/server/session'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { prefs, content } = await requireUser(); const owner = await isOwner(); const theme = prefs.theme === 'system' ? '' : prefs.theme
  return <><Look theme={theme} scale={prefs.text_scale / 100} /><a href="#main" className="btn sr-only z-10 focus:not-sr-only focus:absolute focus:left-3 focus:top-3">Skip to content</a>
    <div className="shell mx-auto grid max-w-[92rem] lg:grid-cols-[15.5rem_minmax(0,1fr)]"><Nav owner={owner} /><main id="main" className="min-w-0 px-4 py-7 sm:px-8 lg:px-12 lg:py-10">
      {content === 'behind' && <p role="status" className="panel mb-6 border-amber bg-amber-wash">The lessons on screen are newer than the copy in the database, and publishing them failed. Reading works, but new questions may not save. Reload to try again.</p>}<OfflineSync theme={theme} scale={prefs.text_scale / 100} /><OwnerContext value={owner}><TutorContext value={owner && !('missing' in tutorConfig()) && correctionsAvailable()}>{children}</TutorContext></OwnerContext></main></div></>
}
/** Applies the saved theme and text size in the first HTML that arrives, so nothing flashes. */
const Look = ({ theme, scale }: { theme: string; scale: number }) => { const vars = `:root{--scale:${scale}}`; return <><style>{vars}</style>{theme && <ThemeTag theme={theme} />}</> }
import { ThemeTag } from '@/components/theme'
