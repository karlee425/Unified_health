import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { AddDayForm } from '@/components/fitness/programs/add-day-form'
import { DayEditor } from '@/components/fitness/programs/day-editor'
import { ProgramControls } from '@/components/fitness/programs/program-controls'
import { ProgramDetailsForm } from '@/components/fitness/programs/program-details-form'
import { getExercises } from '@/lib/data/exercises'
import { getProgram } from '@/lib/data/programs'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'

export const metadata: Metadata = { title: 'Edit program' }

export default async function ProgramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [profile, program, exercises] = await Promise.all([
    getCurrentProfile(user.id),
    getProgram(id),
    getExercises(),
  ])
  if (!program) notFound()

  const usedDays = program.days.map((d) => d.day_index)
  const myEquipment = profile?.available_equipment ?? []

  return (
    <>
      <BackLink href="/fitness/programs">Programs</BackLink>
      <PageHeader title={program.name} />

      <div className="space-y-8">
        <ProgramControls programId={program.id} isActive={program.is_active} />

        <section className="space-y-4">
          <h2 className="text-base font-semibold text-slate-800">Training days</h2>
          {program.days.map((day) => (
            <DayEditor
              key={day.id}
              programId={program.id}
              day={day}
              takenDays={usedDays.filter((d) => d !== day.day_index)}
              exercises={exercises}
              myEquipment={myEquipment}
            />
          ))}
          <AddDayForm programId={program.id} takenDays={usedDays} />
        </section>

        <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-4 text-base font-semibold text-slate-800">Program details</h2>
          <ProgramDetailsForm
            programId={program.id}
            initial={{ name: program.name, goal: program.goal, split_type: program.split_type }}
          />
        </section>
      </div>
    </>
  )
}
