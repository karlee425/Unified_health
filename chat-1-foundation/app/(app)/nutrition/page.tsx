import type { Metadata } from 'next'
import { Utensils } from 'lucide-react'
import { ModulePlaceholder } from '@/components/module-placeholder'

export const metadata: Metadata = { title: 'Nutrition' }

export default function NutritionPage() {
  return (
    <ModulePlaceholder
      title="Nutrition"
      subtitle="Low-friction logging with guidance that never feels like a grade."
      phase="Phase 3"
      icon={Utensils}
      coming={[
        'Macro targets built from your biometrics and goal',
        'Search, saved meals, recipes, text and photo logging',
        '"Ask the Nutritionist" chat with your day in context',
      ]}
    />
  )
}
