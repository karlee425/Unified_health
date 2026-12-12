import type { Metadata } from 'next'
import Link from 'next/link'
import { CalendarDays, ChevronRight, Dumbbell, Library, type LucideIcon } from 'lucide-react'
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
      <div className="mt-4 space-y-3">
        <NavCard
          href="/fitness/programs"
          icon={CalendarDays}
          title="Programs"
          text="Build your training week and set targets for each exercise."
        />
        <NavCard
          href="/fitness/exercises"
          icon={Library}
          title="Exercise library"
          text="Search movements by name, muscle or equipment."
        />
      </div>
    </>
  )
}

function NavCard({
  href,
  icon: Icon,
  title,
  text,
}: {
  href: string
  icon: LucideIcon
  title: string
  text: string
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-stone-300"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-100 text-sage-700">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-slate-800">{title}</span>
        <span className="block text-sm text-slate-500">{text}</span>
      </span>
      <ChevronRight className="h-4 w-4 text-stone-400" aria-hidden />
    </Link>
  )
}
