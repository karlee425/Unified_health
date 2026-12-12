import type { LucideIcon } from 'lucide-react'
import { PageHeader } from '@/components/page-header'

interface ModulePlaceholderProps {
  title: string
  subtitle: string
  phase: string
  icon: LucideIcon
  coming: string[]
}

/** Calm stand-in for modules that land in later build phases. */
export function ModulePlaceholder({ title, subtitle, phase, icon: Icon, coming }: ModulePlaceholderProps) {
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm md:p-8">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-100 text-sage-700">
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div className="space-y-3">
            <p className="text-sm font-medium text-slate-700">Arriving in {phase}</p>
            <ul className="space-y-1.5 text-sm text-slate-600">
              {coming.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-sage-400" aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  )
}
