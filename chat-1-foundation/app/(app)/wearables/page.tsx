import type { Metadata } from 'next'
import { Watch } from 'lucide-react'
import { ModulePlaceholder } from '@/components/module-placeholder'

export const metadata: Metadata = { title: 'Wearables' }

export default function WearablesPage() {
  return (
    <ModulePlaceholder
      title="Wearables"
      subtitle="Recovery, sleep and strain, folded into your daily plan."
      phase="Phase 5"
      icon={Watch}
      coming={[
        'WHOOP, Garmin and Oura connections',
        'Unified daily briefing that adapts training and nutrition to your recovery',
      ]}
    />
  )
}
