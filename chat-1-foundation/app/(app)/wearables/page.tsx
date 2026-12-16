import type { Metadata } from 'next'
import { PageHeader } from '@/components/page-header'
import { WearablesConsole } from '@/components/wearables/console'
import { getCurrentUser } from '@/lib/data/session'
import { getLiftGoals, getWhoopDays } from '@/lib/data/wearables'

export const metadata: Metadata = { title: 'Wearables' }

export default async function WearablesPage() {
  const user = await getCurrentUser()
  const { days, syncedAt, failed } = user ? await getWhoopDays(user.id) : { days: [], syncedAt: null, failed: false }

  const goals = user ? await getLiftGoals(user.id) : []

  return (
    <>
      <PageHeader title="Wearables" subtitle="Today's call, from your WHOOP data." />
      {days.length > 0 ? (
        <WearablesConsole days={days} syncedAt={syncedAt} goals={goals} />
      ) : (
        <p className="rounded-3xl border border-stone-200 bg-white p-6 text-sm text-slate-600">
          {failed ? 'Your wearable data could not be loaded. Refresh to try again.' : 'No wearable data for this account yet.'}
        </p>
      )}
    </>
  )
}
