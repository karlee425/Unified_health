import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { TrainerChat } from '@/components/trainer/trainer-chat'
import { Notice } from '@/components/ui/form'
import { isAiConfigured } from '@/lib/ai/client'
import { getPrograms } from '@/lib/data/programs'
import { getCurrentUser } from '@/lib/data/session'

export const metadata: Metadata = { title: 'Talk to your trainer' }

export default async function TrainerChatPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const programs = await getPrograms()
  const hasProgram = programs.some((p) => p.is_active)

  return (
    <>
      <BackLink href="/fitness/trainer">Personal trainer</BackLink>
      <PageHeader
        title="Talk to your trainer"
        subtitle="Questions, swaps, shorter days, moving runs. Every change is checked against your plan and waits for your OK."
      />
      <div className="space-y-6">
        {!isAiConfigured() ? (
          <Notice>The trainer chat is not switched on yet. You can still edit your plan by hand.</Notice>
        ) : !hasProgram ? (
          <Notice>
            You need a current program first.{' '}
            <Link href="/fitness/trainer" className="underline">
              Let the trainer build one
            </Link>
            , then come back.
          </Notice>
        ) : (
          <TrainerChat />
        )}
        <p className="text-xs text-slate-500">
          General fitness guidance, not medical advice. If something hurts, stop and check with a doctor or physical
          therapist.
        </p>
      </div>
    </>
  )
}
