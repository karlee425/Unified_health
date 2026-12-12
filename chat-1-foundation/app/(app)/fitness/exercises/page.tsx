import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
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
      <Link
        href="/fitness"
        className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        Fitness
      </Link>
      <PageHeader title="Exercise library" subtitle="Every movement you can add to a program or swap in." />
      <ExerciseLibrary exercises={exercises} myEquipment={profile?.available_equipment ?? []} />
    </>
  )
}
