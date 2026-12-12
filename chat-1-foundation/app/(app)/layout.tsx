import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { BottomTabs } from '@/components/nav/bottom-tabs'
import { MobileHeader } from '@/components/nav/mobile-header'
import { Sidebar } from '@/components/nav/sidebar'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'

export default async function AppLayout({ children }: { children: ReactNode }) {
  // Middleware already guards these routes; this is defense in depth + the onboarding gate.
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const profile = await getCurrentProfile(user.id)
  if (!profile?.primary_goal) redirect('/onboarding')

  return (
    <div className="min-h-dvh md:flex">
      <Sidebar displayName={profile.full_name} email={user.email} />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <main className="flex-1 px-5 py-6 pb-28 md:px-10 md:py-10 md:pb-10">
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>
      </div>

      <BottomTabs />
    </div>
  )
}
