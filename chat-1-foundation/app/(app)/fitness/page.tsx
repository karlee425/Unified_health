import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CalendarDays, ChevronRight, Footprints, Library, Sparkles, type LucideIcon } from 'lucide-react'
import { LiftGoals } from '@/components/fitness/lift-goals'
import { PageHeader } from '@/components/page-header'
import { StartWorkoutButton } from '@/components/fitness/start-workout-button'
import { WeekPlan } from '@/components/fitness/week-plan'
import { APP_TIME_ZONE } from '@/lib/constants'
import { getProgram, getPrograms } from '@/lib/data/programs'
import { getCurrentUser } from '@/lib/data/session'
import { getLiftGoals } from '@/lib/data/wearables'
import { getTrainerPreferences } from '@/lib/data/trainer'
import { getOpenSession, getRecentSessions } from '@/lib/data/workouts'
import { runPrescription } from '@/lib/trainer/runs'

export const metadata: Metadata = { title: 'Fitness' }

export default async function FitnessPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [programs, open, recent, prefs] = await Promise.all([
    getPrograms(),
    getOpenSession(),
    getRecentSessions(5),
    getTrainerPreferences(),
  ])
  const runs = (prefs?.runs ?? []).map((r) => ({ day_index: r.day_index, kind: r.kind, ...runPrescription(r.kind) }))
  const goals = await getLiftGoals(user.id)
  const activeId = programs.find((p) => p.is_active)?.id
  const active = activeId ? await getProgram(activeId) : null

  return (
    <>
      <PageHeader title="Fitness" subtitle="Evidence-based training that remembers where you left off." />

      <div className="space-y-8">
        <LiftGoals goals={goals} />
        {open && (
          <Link
            href={`/fitness/session/${open.id}`}
            className="flex items-center gap-4 rounded-3xl border border-sage-300 bg-white p-5 shadow-sm transition hover:border-sage-400"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium uppercase tracking-wide text-sage-700">
                In progress
              </span>
              <span className="block text-base font-semibold text-slate-800">{open.workout_name}</span>
              <span className="block text-sm text-slate-500">Pick up where you left off.</span>
            </span>
            <ChevronRight className="h-5 w-5 text-stone-400" aria-hidden />
          </Link>
        )}

        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-slate-800">{active ? active.name : 'This week'}</h2>
            {active && (
              <Link href={`/fitness/programs/${active.id}`} className="text-sm text-sage-700 hover:underline">
                Edit
              </Link>
            )}
          </div>
          {active && active.days.length > 0 ? (
            <WeekPlan
              canStart={!open}
              runs={runs}
              days={active.days.map((d) => ({
                id: d.id,
                day_index: d.day_index,
                name: d.name,
                exerciseCount: d.targets.length,
              }))}
            />
          ) : (
            <div className="rounded-3xl border border-stone-200 bg-white p-5 text-sm text-slate-600">
              {active ? 'Your program has no training days yet. ' : 'No program yet. '}
              {active ? (
                <Link href={`/fitness/programs/${active.id}`} className="text-sage-700 underline">
                  Add a day
                </Link>
              ) : (
                <>
                  <Link href="/fitness/trainer" className="text-sage-700 underline">
                    Let your trainer build one
                  </Link>{' '}
                  or{' '}
                  <Link href="/fitness/programs" className="text-sage-700 underline">
                    build your own
                  </Link>
                </>
              )}
              , or start a one-off workout below.
            </div>
          )}
          {!open && (
            <StartWorkoutButton programWorkoutId={null} label="Start an empty workout" variant="secondary" />
          )}
        </section>

        {recent.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-slate-800">Recent workouts</h2>
            <ul className="divide-y divide-stone-100 overflow-hidden rounded-3xl border border-stone-200 bg-white">
              {recent.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/fitness/session/${s.id}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50"
                  >
                    <span className="flex-1 truncate text-sm text-slate-800">{s.workout_name}</span>
                    <span className="text-xs text-slate-500">
                      {new Date(s.started_at).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        timeZone: APP_TIME_ZONE,
                      })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="space-y-3">
          <NavCard
            href="/fitness/trainer"
            icon={Sparkles}
            title="Personal trainer"
            text={
              active?.source === 'trainer'
                ? 'See why your plan looks the way it does, or rebuild it.'
                : 'Get a plan built from your goal, schedule and equipment.'
            }
          />
          <NavCard
            href="/fitness/programs"
            icon={CalendarDays}
            title="Programs"
            text="Build your training week and set targets for each exercise."
          />
          <NavCard href="/fitness/runs" icon={Footprints} title="Runs" text="Log a run and see your pace." />
          <NavCard
            href="/fitness/exercises"
            icon={Library}
            title="Exercise library"
            text="Search movements by name, muscle or equipment."
          />
        </div>
      </div>
    </>
  )
}

function NavCard({
  href,
  icon: Icon,
  title,
  text,
}: {
  href: string
  icon: LucideIcon
  title: string
  text: string
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-stone-300"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-100 text-sage-700">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-slate-800">{title}</span>
        <span className="block text-sm text-slate-500">{text}</span>
      </span>
      <ChevronRight className="h-4 w-4 text-stone-400" aria-hidden />
    </Link>
  )
}
