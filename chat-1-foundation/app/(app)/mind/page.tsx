import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { MindPanel } from '@/components/mind/mind-panel'
import { PageHeader } from '@/components/page-header'
import { APP_TIME_ZONE } from '@/lib/constants'
import { getCurrentUser } from '@/lib/data/session'
import type { Mood } from '@/lib/mind/options'
import { todayIn } from '@/lib/nutrition/logging'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Mind' }

export default async function MindPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const supabase = await createClient()
  const [checkin, journal] = await Promise.all([
    supabase.from('mind_checkins').select('mood').eq('user_id', user.id).eq('date', todayIn(APP_TIME_ZONE)).maybeSingle(),
    supabase.from('mind_journal').select('id, entry, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
  ])

  const entries = (journal.data ?? []).map((j) => ({
    id: j.id as string,
    entry: j.entry as string,
    when: new Date(j.created_at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: APP_TIME_ZONE }),
  }))

  return (
    <>
      <PageHeader title="Mind" subtitle="How are you feeling?" />
      <MindPanel mood={(checkin.data?.mood as Mood | undefined) ?? null} entries={entries} />
    </>
  )
}
