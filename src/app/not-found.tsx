import Link from 'next/link'
import { Sign } from '@/components/nav'
export default function NotFound() { return <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 px-5 py-12"><p className="flex items-center gap-3 text-lg font-bold tracking-tight"><Sign size={36} />Security+ Academy</p><h1 className="mt-4">This page does not exist</h1><p className="text-soft">The address may be mistyped, or the item belongs to another account.</p><p><Link className="btn btn-main" href="/">Go to the dashboard</Link></p></main> }
