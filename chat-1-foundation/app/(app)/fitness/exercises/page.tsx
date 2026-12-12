import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { CustomExerciseForm } from '@/components/fitness/custom-exercise-form'
import { ExerciseLibrary } from '@/components/fitness/exercise-library'
import { PageHeader } from '@/components/page-header'
import { getExercises } from '@/lib/data/exercises'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'

export const metadata: Metadata = { title: 'Exercise library' }

export default async function ExerciseLibraryPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [profile, exercises] = await Promise.all([getCurrentProfile(user.id), getExercises()])

  return (
    <>
      <BackLink href="/fitness">Fitness</BackLink>
      <PageHeader title="Exercise library" subtitle="Every movement you can add to a program or swap in." />
      <div className="space-y-6">
        <CustomExerciseForm />
        <ExerciseLibrary exercises={exercises} myEquipment={profile?.available_equipment ?? []} />
      </div>
    </>
  )
}
