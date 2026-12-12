import type { Metadata } from 'next'
import { Brain } from 'lucide-react'
import { ModulePlaceholder } from '@/components/module-placeholder'

export const metadata: Metadata = { title: 'Mind' }

export default function MindPage() {
  return (
    <ModulePlaceholder
      title="Mind"
      subtitle="A quiet space to write, reflect and talk things through."
      phase="Phase 4"
      icon={Brain}
      coming={[
        'Distraction-free daily journal',
        'AI companion with Listen / Feedback and Soft / Direct switches',
      ]}
    />
  )
}
