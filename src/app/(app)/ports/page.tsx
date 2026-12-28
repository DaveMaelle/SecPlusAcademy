import { Ports } from '@/components/ports'
import { portDrills, protocols } from '@/lib/server/content'
import { PageHead } from '@/components/ui'

export const metadata = { title: 'Ports trainer' }
export default async function PortsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams
  return <div className="space-y-6"><PageHead title="Ports trainer">{protocols.length} protocols: what they do, how they protect data, and what a firewall has to permit. A port is a convention and not a guarantee: any program can use any port.</PageHead><Ports key={q} rows={protocols} drills={portDrills} start={q.slice(0, 60)} /></div>
}
