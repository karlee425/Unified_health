import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { DeleteRunButton } from '@/components/fitness/runs/delete-run-button'
import { RunForm } from '@/components/fitness/runs/run-form'
import { getRecentRuns } from '@/lib/data/runs'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'
import { getTrainerPreferences } from '@/lib/data/trainer'
import { APP_TIME_ZONE } from '@/lib/constants'
import { WEEKDAYS } from '@/lib/fitness/program'
import { distanceUnit, formatDuration, formatPace, fromKm, RUN_KIND_LABELS, RUN_KINDS, type RunKind } from '@/lib/fitness/runs'
import { todayIn } from '@/lib/nutrition/logging'
import { nextLongRun, runPrescription } from '@/lib/trainer/runs'

export const metadata: Metadata = { title: 'Runs' }

export default async function RunsPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [{ kind }, profile, runs, prefs] = await Promise.all([
    searchParams,
    getCurrentProfile(user.id),
    getRecentRuns(20),
    getTrainerPreferences(),
  ])
  const unit = profile?.unit_preference ?? 'imperial'
  const initialKind = RUN_KINDS.includes(kind as RunKind) ? (kind as RunKind) : 'easy'
  const planned = prefs?.runs ?? []
  const longNote = planned.some((r) => r.kind === 'long') ? nextLongRun(runs, todayIn(APP_TIME_ZONE), unit) : null

  return (
    <>
      <BackLink href="/fitness">Fitness</BackLink>
      <PageHeader title="Runs" subtitle="Log a run in a few taps. Pace is worked out for you." />

      <div className="space-y-8">
        {planned.length > 0 && (
          <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-800">Your running week</h2>
            <ul className="mt-2 space-y-1.5 text-sm">
              {planned.map((r) => {
                const rx = runPrescription(r.kind)
                return (
                  <li key={r.day_index} className="text-slate-700">
                    <span className="font-medium">{WEEKDAYS[r.day_index]}</span> · {rx.title}
                    <span className="text-slate-500"> · {rx.summary}</span>
                  </li>
                )
              })}
            </ul>
            {longNote && <p className="mt-3 text-sm text-sage-800">{longNote}</p>}
          </section>
        )}

        <RunForm unit={unit} initialKind={initialKind} />

        {runs.length === 0 && (
          <p className="rounded-2xl border border-stone-200 bg-white px-4 py-5 text-sm text-slate-600">
            No runs yet. Log your first one above and it will show up here with its pace.
          </p>
        )}

        {runs.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-slate-800">Recent runs</h2>
            <ul className="divide-y divide-stone-100 overflow-hidden rounded-3xl border border-stone-200 bg-white">
              {runs.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800">
                      {fromKm(r.distance_km, unit)} {distanceUnit(unit)} · {formatDuration(r.duration_sec)} ·{' '}
                      {formatPace(r.duration_sec, r.distance_km, unit)}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {new Date(`${r.performed_on}T12:00:00`).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                      {' · '}
                      {RUN_KIND_LABELS[r.kind]}
                      {r.avg_hr !== null && ` · ${r.avg_hr} bpm`}
                      {r.rpe !== null && ` · effort ${r.rpe}`}
                      {r.notes && ` · ${r.notes}`}
                    </p>
                  </div>
                  <DeleteRunButton runId={r.id} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  )
}
