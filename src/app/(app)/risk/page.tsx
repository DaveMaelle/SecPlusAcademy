import { Risk } from '@/components/risk'
import { PageHead } from '@/components/ui'

export const metadata = { title: 'Risk calculator' }
export default function RiskPage() {
  return <div className="space-y-6"><PageHead title="Risk calculator">Calculate what a risk costs each year and what a control is worth, practice with new numbers, and look up terms that have several meanings.</PageHead><Risk /></div>
}
