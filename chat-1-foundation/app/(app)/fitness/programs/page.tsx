import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { ProgramDetailsForm } from '@/components/fitness/programs/program-details-form'
import { getPrograms } from '@/lib/data/programs'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'
import { SPLIT_LABELS } from '@/lib/fitness/program'
import { GOAL_OPTIONS } from '@/lib/onboarding/options'

export const metadata: Metadata = { title: 'Programs' }

const GOAL_LABEL = Object.fromEntries(GOAL_OPTIONS.map((o) => [o.value, o.label]))

export default async function ProgramsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [profile, programs] = await Promise.all([getCurrentProfile(user.id), getPrograms()])

  return (
    <>
      <BackLink href="/fitness">Fitness</BackLink>
      <PageHeader
        title="Programs"
        subtitle="Your training week: which days, which exercises, and the targets for each."
      />

      {programs.length > 0 && (
        <ul className="mb-8 space-y-3">
          {programs.map((p) => (
            <li key={p.id}>
              <Link
                href={`/fitness/programs/${p.id}`}
                className="flex items-center gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-stone-300"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-slate-800">{p.name}</span>
                    {p.is_active && (
                      <span className="shrink-0 rounded-full bg-sage-100 px-2 py-0.5 text-xs font-medium text-sage-800">
                        Current
                      </span>
                    )}
                  </span>
                  <span className="block text-sm text-slate-500">
                    {[
                      `${p.day_count} ${p.day_count === 1 ? 'day' : 'days'} a week`,
                      p.split_type && SPLIT_LABELS[p.split_type],
                      p.goal && GOAL_LABEL[p.goal],
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-stone-400" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="mb-1 text-base font-semibold text-slate-800">
          {programs.length === 0 ? 'Build your first program' : 'New program'}
        </h2>
        <p className="mb-5 text-sm text-slate-500">
          Name it now. You&apos;ll add training days and exercises on the next screen.
        </p>
        <ProgramDetailsForm defaultGoal={profile?.primary_goal ?? null} />
      </section>
    </>
  )
}
