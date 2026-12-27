import { Risk } from '@/components/risk'

export const metadata = { title: 'Risk calculator' }
export default function RiskPage() {
  return <div><h1>Risk calculator</h1><p className="mb-6 mt-2 max-w-prose text-soft">Calculate what a risk costs each year and what a control is worth, practice with new numbers, and look up terms that have several meanings.</p><Risk /></div>
}
