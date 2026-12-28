import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = { title: { default: 'Security+ Academy', template: '%s | Security+ Academy' }, description: 'A private study platform for CompTIA Security+ SY0-701.', robots: { index: false, follow: false } }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: [{ media: '(prefers-color-scheme: light)', color: '#eff0f6' }, { media: '(prefers-color-scheme: dark)', color: '#110f22' }] }
export const dynamic = 'force-dynamic' // every page is personal, and the per-request nonce needs it
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="en" suppressHydrationWarning><body>{children}</body></html> }
