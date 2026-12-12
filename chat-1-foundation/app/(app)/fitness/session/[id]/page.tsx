import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { SessionLogger } from '@/components/fitness/session/session-logger'
import type { LoggerItem } from '@/components/fitness/session/types'
import { APP_TIME_ZONE } from '@/lib/constants'
import { getExercises } from '@/lib/data/exercises'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'
import { getLastTimes, getSession } from '@/lib/data/workouts'
import { formatLoad, LOAD_STEP, toDisplay } from '@/lib/fitness/load'
import { suggestNext } from '@/lib/fitness/progression'

export const metadata: Metadata = { title: 'Workout' }

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [profile, session, exercises] = await Promise.all([
    getCurrentProfile(user.id),
    getSession(id),
    getExercises(),
  ])
  if (!session) notFound()

  const unit = profile?.unit_preference ?? 'imperial'
  const byId = new Map(exercises.map((e) => [e.id, e]))

  if (session.completed_at) {
    return <FinishedSession session={session} unit={unit} names={byId} />
  }

  const lastTimes = await getLastTimes(
    session.plan.map((p) => p.exercise_id),
    session.id,
  )

  const items: LoggerItem[] = session.plan.map((entry) => {
    const exercise = byId.get(entry.exercise_id) ?? null
    const equipment = exercise?.equipment_required ?? 'machine'
    const step = LOAD_STEP[unit][equipment]
    const show = (kg: number | null) => (kg === null ? null : toDisplay(kg, unit, equipment))
    const last = lastTimes[entry.exercise_id]
    const lastSets = last?.sets.map((s) => ({ load: show(s.weight_kg), reps: s.reps, rir: s.rir })) ?? []

    return {
      entry,
      exercise,
      step,
      lastTime: last ? { date: last.date, sets: lastSets } : null,
      suggestion: suggestNext({
        repMin: entry.rep_min,
        repMax: entry.rep_max,
        targetSets: entry.target_sets,
        lastWorkingSets: lastSets,
        step,
      }),
      saved: session.sets
        .filter((s) => s.exercise_id === entry.exercise_id)
        .map((s) => ({ id: s.id, set_type: s.set_type, load: show(s.weight_kg), reps: s.reps, rir: s.rir })),
    }
  })

  return (
    <>
      <BackLink href="/fitness">Fitness</BackLink>
      <PageHeader
        title={session.workout_name}
        subtitle={`Started ${new Date(session.started_at).toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          timeZone: APP_TIME_ZONE,
        })}. Each set saves as you tick it.`}
      />
      <SessionLogger
        sessionId={session.id}
        workoutName={session.workout_name}
        unit={unit}
        items={items}
        exercises={exercises}
        myEquipment={profile?.available_equipment ?? []}
      />
    </>
  )
}

function FinishedSession({
  session,
  unit,
  names,
}: {
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>
  unit: 'imperial' | 'metric'
  names: Map<string, { name: string; equipment_required: Parameters<typeof toDisplay>[2] }>
}) {
  const groups = new Map<string, typeof session.sets>()
  for (const s of session.sets) groups.set(s.exercise_id, [...(groups.get(s.exercise_id) ?? []), s])

  return (
    <>
      <BackLink href="/fitness">Fitness</BackLink>
      <PageHeader
        title={session.workout_name}
        subtitle={new Date(session.started_at).toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          timeZone: APP_TIME_ZONE,
        })}
      />
      <ul className="space-y-3">
        {[...groups].map(([exerciseId, sets]) => {
          const ex = names.get(exerciseId)
          return (
            <li key={exerciseId} className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
              <p className="text-sm font-medium text-slate-800">{ex?.name ?? 'Exercise'}</p>
              <p className="mt-1 text-sm text-slate-600">
                {sets
                  .filter((s) => s.set_type !== 'warmup')
                  .map(
                    (s) =>
                      `${formatLoad(
                        s.weight_kg === null
                          ? null
                          : toDisplay(s.weight_kg, unit, ex?.equipment_required ?? 'machine'),
                        unit,
                      )} × ${s.reps}`,
                  )
                  .join(', ')}
              </p>
            </li>
          )
        })}
      </ul>
      {(session.session_rpe !== null || session.notes) && (
        <p className="mt-4 text-sm text-slate-600">
          {session.session_rpe !== null && `Effort ${session.session_rpe} of 10. `}
          {session.notes}
        </p>
      )}
    </>
  )
}
