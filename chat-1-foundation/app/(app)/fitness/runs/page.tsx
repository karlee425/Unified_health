import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { DeleteRunButton } from '@/components/fitness/runs/delete-run-button'
import { RunForm } from '@/components/fitness/runs/run-form'
import { getRecentRuns } from '@/lib/data/runs'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'
import { distanceUnit, formatDuration, formatPace, fromKm, RUN_KIND_LABELS } from '@/lib/fitness/runs'

export const metadata: Metadata = { title: 'Runs' }

export default async function RunsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [profile, runs] = await Promise.all([getCurrentProfile(user.id), getRecentRuns(20)])
  const unit = profile?.unit_preference ?? 'imperial'

  return (
    <>
      <BackLink href="/fitness">Fitness</BackLink>
      <PageHeader title="Runs" subtitle="Log a run in a few taps. Pace is worked out for you." />

      <div className="space-y-8">
        <RunForm unit={unit} />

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
