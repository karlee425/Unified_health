import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Leaf } from 'lucide-react'
import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard'
import { APP_NAME } from '@/lib/constants'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'

export const metadata: Metadata = { title: 'Welcome' }

export default async function OnboardingPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const profile = await getCurrentProfile(user.id)
  // Already finished? Nothing to do here.
  if (profile?.primary_goal) redirect('/dashboard')

  const initialName =
    profile?.full_name ?? (typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '')

  return (
    <main className="flex min-h-dvh items-start justify-center bg-gradient-to-b from-sage-50 via-stone-50 to-stone-100 px-5 py-8 sm:items-center sm:py-12">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-sage-100 text-sage-700">
            <Leaf className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-base font-semibold tracking-tight text-slate-800">{APP_NAME}</span>
        </div>

        <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <OnboardingWizard initialName={initialName} />
        </div>
      </div>
    </main>
  )
}
