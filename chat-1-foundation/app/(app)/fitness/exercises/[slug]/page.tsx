import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { EquipmentTag } from '@/components/fitness/exercise-filters'
import { PageHeader } from '@/components/page-header'
import { APP_TIME_ZONE } from '@/lib/constants'
import { getExerciseBySlug, getExerciseHistory } from '@/lib/data/exercises'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'
import { formatLoad, toDisplay } from '@/lib/fitness/load'
import { MUSCLE_LABELS } from '@/lib/fitness/vocab'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const exercise = await getExerciseBySlug(slug)
  return { title: exercise?.name ?? 'Exercise' }
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: APP_TIME_ZONE })

export default async function ExercisePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) notFound()

  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [profile, exercise] = await Promise.all([getCurrentProfile(user.id), getExerciseBySlug(slug)])
  if (!exercise) notFound()

  const history = await getExerciseHistory(exercise.id)
  const unit = profile?.unit_preference ?? 'imperial'
  const show = (kg: number | null) =>
    formatLoad(kg === null ? null : toDisplay(kg, unit, exercise.equipment_required), unit)

  return (
    <>
      <BackLink href="/fitness/exercises">Exercise library</BackLink>
      <PageHeader title={exercise.name} />

      <div className="space-y-6">
        <section className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-sage-100 px-2.5 py-1 text-xs font-medium text-sage-800">
              {MUSCLE_LABELS[exercise.primary_muscle_group]}
            </span>
            {exercise.secondary_muscle_groups.map((m) => (
              <span key={m} className="rounded-full bg-stone-100 px-2.5 py-1 text-xs text-slate-600">
                {MUSCLE_LABELS[m]}
              </span>
            ))}
            <EquipmentTag exercise={exercise} />
          </div>
          {exercise.biomechanical_notes && (
            <p className="text-sm leading-relaxed text-slate-600">{exercise.biomechanical_notes}</p>
          )}
          {exercise.aliases.length > 0 && (
            <p className="text-xs text-slate-500">Also called {exercise.aliases.join(', ')}.</p>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-800">Your history</h2>
          {history.sessions.length === 0 ? (
            <p className="rounded-3xl border border-stone-200 bg-white p-5 text-sm text-slate-600">
              Nothing logged yet. Your sets show up here after your first session with it.
            </p>
          ) : (
            <>
              {history.best && (
                <p className="rounded-3xl border border-sage-200 bg-sage-50 p-5 text-sm text-slate-700">
                  Best set: <span className="font-semibold">{show(history.best.weight_kg)}</span> ×{' '}
                  {history.best.reps} on {day(history.best.date)}
                </p>
              )}
              <ul className="divide-y divide-stone-100 overflow-hidden rounded-3xl border border-stone-200 bg-white">
                {history.sessions.map((s) => (
                  <li key={s.sessionId} className="flex gap-3 px-4 py-3 text-sm">
                    <span className="w-14 shrink-0 text-slate-500">{day(s.date)}</span>
                    <span className="text-slate-800">
                      {s.sets.map((set) => `${show(set.weight_kg)} × ${set.reps}`).join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </>
  )
}
