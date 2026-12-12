import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronRight, Dumbbell, Library } from 'lucide-react'
import { ModulePlaceholder } from '@/components/module-placeholder'

export const metadata: Metadata = { title: 'Fitness' }

export default function FitnessPage() {
  return (
    <>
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
      <Link
        href="/fitness/exercises"
        className="mt-4 flex items-center gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-stone-300"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-100 text-sage-700">
          <Library className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-slate-800">Exercise library</span>
          <span className="block text-sm text-slate-500">Search movements by name, muscle or equipment.</span>
        </span>
        <ChevronRight className="h-4 w-4 text-stone-400" aria-hidden />
      </Link>
    </>
  )
}
