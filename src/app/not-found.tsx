import Link from 'next/link'
export default function NotFound() { return <main className="mx-auto max-w-xl space-y-4 px-5 py-20"><h1>This page does not exist</h1><p>The address may be mistyped, or the item belongs to another account.</p><p><Link className="btn btn-main" href="/">Go to the dashboard</Link></p></main> }
