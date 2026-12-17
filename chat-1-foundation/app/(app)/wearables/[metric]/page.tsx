import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { MetricDetail } from '@/components/wearables/metric-detail'
import { getCurrentUser } from '@/lib/data/session'
import { getWhoopDays } from '@/lib/data/wearables'
import { METRICS, type Metric } from '@/lib/wearables/view'

export const metadata: Metadata = { title: 'Details' }

export default async function MetricPage({ params }: { params: Promise<{ metric: string }> }) {
  const { metric } = await params
  if (!METRICS.includes(metric as Metric)) notFound()
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const { days } = await getWhoopDays(user.id)
  if (days.length === 0) redirect('/dashboard')

  return (
    <>
      <BackLink href="/dashboard">Today</BackLink>
      <MetricDetail metric={metric as Metric} days={days} />
    </>
  )
}
