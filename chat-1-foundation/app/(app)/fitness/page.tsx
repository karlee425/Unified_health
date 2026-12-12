import type { Metadata } from 'next'
import { Dumbbell } from 'lucide-react'
import { ModulePlaceholder } from '@/components/module-placeholder'

export const metadata: Metadata = { title: 'Fitness' }

export default function FitnessPage() {
  return (
    <ModulePlaceholder
      title="Fitness"
      subtitle="Evidence-based training that remembers where you left off."
      phase="Phase 2"
      icon={Dumbbell}
      coming={[
        'Program builder tailored to your goal and equipment',
        'Live workout logger with your last session as the baseline',
        'Muscle-group-aware exercise swaps',
      ]}
    />
  )
}
