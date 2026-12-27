import { Ports } from '@/components/ports'
import { portDrills, protocols } from '@/lib/server/content'

export const metadata = { title: 'Ports trainer' }
export default async function PortsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams
  return <div><h1>Ports trainer</h1><p className="mb-6 mt-2 max-w-prose text-soft">{protocols.length} protocols: what they do, how they protect data, and what a firewall has to permit. A port is a convention and not a guarantee: any program can use any port.</p><Ports key={q} rows={protocols} drills={portDrills} start={q.slice(0, 60)} /></div>
}
