import { headers } from 'next/headers'
/** Runs before first paint. The value is one of two constants and the script carries the request's nonce. */
export async function ThemeTag({ theme }: { theme: string }) { const nonce = (await headers()).get('x-nonce') ?? undefined; return <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `document.documentElement.dataset.theme=${theme === 'dark' ? '"dark"' : '"light"'}` }} /> }
