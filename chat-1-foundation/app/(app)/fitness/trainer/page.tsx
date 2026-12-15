import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight, Footprints, MessageCircle, Utensils } from 'lucide-react'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { TrainerForm, type TrainerDefaults } from '@/components/trainer/trainer-form'
import { Notice } from '@/components/ui/form'
import { getExercises } from '@/lib/data/exercises'
import { getProgram, getPrograms } from '@/lib/data/programs'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'
import { getNutritionTargets, getTrainerPreferences } from '@/lib/data/trainer'
import { SPLIT_LABELS, WEEKDAYS } from '@/lib/fitness/program'
import { cx } from '@/lib/utils'
import { GOAL_OPTIONS } from '@/lib/onboarding/options'
import { runPrescription, runWeekNote } from '@/lib/trainer/runs'
import {
  EMPHASIS_GROUPS,
  TRAINING_EVIDENCE,
  VOLUME_GROUPS,
  cardioAdvice,
  estimateMinutes,
  volumeStatus,
  volumeTarget,
  weeklyVolume,
} from '@/lib/trainer/plan'

const STATUS_TEXT = { light: 'Light', on_target: 'On target', focus: 'Focus', high: 'High' } as const

export const metadata: Metadata = { title: 'Personal trainer' }

export default async function TrainerPage({ searchParams }: { searchParams: Promise<{ built?: string }> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [{ built }, profile, prefs, programs, library, targets] = await Promise.all([
    searchParams,
    getCurrentProfile(user.id),
    getTrainerPreferences(),
    getPrograms(),
    getExercises(),
    getNutritionTargets(),
  ])
  const activeSummary = programs.find((p) => p.is_active && p.source === 'trainer')
  const plan = activeSummary ? await getProgram(activeSummary.id) : null

  const defaults: TrainerDefaults = {
    goal: profile?.primary_goal ?? '',
    experience: prefs?.experience ?? '',
    emphasis: prefs?.emphasis ?? 'balanced',
    session_minutes: prefs?.session_minutes ?? 60,
    training_days: prefs?.training_days ?? [0, 2, 4],
    equipment: profile?.available_equipment?.length ? profile.available_equipment : ['bodyweight'],
    functional_day: prefs?.functional_day ?? null,
    runs: prefs?.runs ?? [],
  }

  const byId = new Map(library.map((e) => [e.id, e]))
  const goal = plan?.goal ?? profile?.primary_goal ?? null
  const experience = prefs?.experience ?? 'intermediate'
  const volume = plan ? weeklyVolume(plan.days, library) : null
  const range = goal ? volumeTarget(goal, experience) : null
  const goalLabel = GOAL_OPTIONS.find((g) => g.value === goal)?.label
  const focus = prefs ? EMPHASIS_GROUPS[prefs.emphasis] : []

  return (
    <>
      <BackLink href="/fitness">Fitness</BackLink>
      <PageHeader
        title="Personal trainer"
        subtitle="A training plan built from your goal, schedule and equipment, using what the research shows works."
      />

      <div className="space-y-8">
        {built && plan && (
          <Notice tone="info">
            Your plan is ready and is now your current program. Start today&apos;s workout from Fitness.
          </Notice>
        )}

        {plan && (
          <section className="space-y-4">
            <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
              <p className="text-xs font-medium uppercase tracking-wide text-sage-700">Your plan</p>
              <h2 className="text-lg font-semibold text-slate-800">{plan.name}</h2>
              <p className="text-sm text-slate-500">
                {plan.split_type ? SPLIT_LABELS[plan.split_type] : 'Custom'}
                {goalLabel ? ` · ${goalLabel}` : ''}
                {prefs ? ` · about ${prefs.session_minutes} min a session` : ''}
              </p>

              <ol className="mt-5 space-y-5">
                {WEEKDAYS.map((weekday, i) => {
                  const day = plan.days.find((d) => d.day_index === i)
                  const run = prefs?.runs.find((r) => r.day_index === i)
                  const rx = run ? runPrescription(run.kind) : null
                  if (!day && !rx) {
                    return (
                      <li key={weekday} className="text-sm text-slate-400">
                        {weekday} · Rest
                      </li>
                    )
                  }
                  return (
                    <li key={weekday}>
                      {day && (
                        <>
                          <div className="flex items-baseline justify-between gap-3">
                            <h3 className="text-sm font-semibold text-slate-800">
                              {weekday} · {day.name}
                            </h3>
                            <span className="shrink-0 text-xs text-slate-500">~{estimateMinutes(day.targets)} min</span>
                          </div>
                          <ul className="mt-1.5 divide-y divide-stone-100 text-sm">
                            {day.targets.map((t, idx) => {
                              const ex = byId.get(t.exercise_id)
                              const second = t.superset && day.targets[idx - 1]?.superset === t.superset
                              return (
                                <li key={t.exercise_id} className="flex justify-between gap-3 py-1.5">
                                  <span className="flex min-w-0 items-baseline gap-2 text-slate-700">
                                    {t.superset && (
                                      <span
                                        className="shrink-0 rounded-md bg-sage-100 px-1.5 text-xs font-semibold text-sage-800"
                                        title="Superset: do these two back to back, then rest"
                                      >
                                        {t.superset}
                                        {second ? 2 : 1}
                                      </span>
                                    )}
                                    <span className="truncate">{ex?.name ?? 'Exercise'}</span>
                                  </span>
                                  <span className="shrink-0 tabular-nums text-slate-500">
                                    {t.target_sets} × {t.rep_min}–{t.rep_max}
                                    {t.rir_target !== null ? ` · RIR ${t.rir_target}` : ''}
                                  </span>
                                </li>
                              )
                            })}
                          </ul>
                        </>
                      )}
                      {rx && (
                        <p className={cx('flex items-center gap-2 text-sm', day ? 'mt-2' : '')}>
                          <Footprints className="h-4 w-4 shrink-0 text-sage-700" aria-hidden />
                          <span className="text-slate-800">
                            {day ? '' : `${weekday} · `}
                            <span className="font-semibold">{rx.title}</span>
                            <span className="text-slate-500"> · {rx.summary}</span>
                          </span>
                        </p>
                      )}
                    </li>
                  )
                })}
              </ol>
              {plan.days.some((d) => d.targets.some((t) => t.superset)) && (
                <p className="mt-4 text-xs text-slate-500">
                  Matching letters (A1 and A2) are supersets: do a set of each back to back, then rest. They work
                  different muscles, so you fit more in without cutting rest where it matters.
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/fitness"
                  className="inline-flex items-center justify-center rounded-xl bg-sage-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-sage-700"
                >
                  Go to today&apos;s workout
                </Link>
                <Link
                  href={`/fitness/programs/${plan.id}`}
                  className="inline-flex items-center justify-center rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-stone-50"
                >
                  Fine-tune exercises
                </Link>
              </div>
            </div>

            {volume && range && (
              <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
                <h2 className="text-base font-semibold text-slate-800">Weekly sets per muscle</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  The shaded band is the range this plan aims for ({range.min} to {range.max} sets). Sets count fully
                  for the main muscle and half for helpers.
                </p>
                <ul className="mt-4 space-y-2.5">
                  {VOLUME_GROUPS.map((g) => {
                    const sets = volume[g.key]
                    const scale = range.max + 10
                    const pct = (n: number) => `${Math.min(100, (n / scale) * 100)}%`
                    const status = volumeStatus(sets, range, focus.includes(g.key))
                    return (
                      <li key={g.key} className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-3 text-sm">
                        <span className="text-slate-700">{g.label}</span>
                        <span className="relative h-2.5 rounded-full bg-stone-100" aria-hidden>
                          <span
                            className="absolute inset-y-0 rounded-full bg-sage-100"
                            style={{ left: pct(range.min), width: `calc(${pct(range.max)} - ${pct(range.min)})` }}
                          />
                          <span className="absolute inset-y-0 left-0 rounded-full bg-sage-500" style={{ width: pct(sets) }} />
                        </span>
                        <span className="text-right tabular-nums text-slate-600">
                          {sets}
                          {status === 'focus' ? (
                            <span className="ml-1 text-xs text-sage-700">focus</span>
                          ) : (
                            <span className="sr-only"> sets, {STATUS_TEXT[status]}</span>
                          )}
                        </span>
                      </li>
                    )
                  })}
                </ul>
                <p className="mt-3 text-xs text-slate-500">
                  Arms and shoulders often read light on short sessions: presses and rows train them too, and the
                  research counts direct work for size.
                </p>
              </div>
            )}

            <Link
              href="/nutrition/plan"
              className="flex items-center gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-stone-300"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sage-100 text-sage-700">
                <Utensils className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-800">Fuel for this plan</span>
                <span className="block text-sm text-slate-500">
                  {targets
                    ? `${targets.calories.toLocaleString('en-US')} kcal · ${targets.protein_g} g protein a day, with meal guidance`
                    : 'Add your height, weight and date of birth to get calorie and macro targets.'}
                </span>
              </span>
              <ChevronRight className="h-5 w-5 text-stone-400" aria-hidden />
            </Link>

            <Link
              href="/coach"
              className="flex items-center gap-4 rounded-3xl border border-sage-200 bg-sage-50 p-5 shadow-sm transition hover:border-sage-300"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-sage-700">
                <MessageCircle className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-800">Talk to your trainer</span>
                <span className="block text-sm text-slate-500">
                  Send your week to your coach in Claude. Changes it suggests come back here for you to approve.
                </span>
              </span>
              <ChevronRight className="h-5 w-5 text-stone-400" aria-hidden />
            </Link>

            {prefs && prefs.runs.length > 0 ? (
              <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
                <h2 className="text-base font-semibold text-slate-800">Your running week</h2>
                <p className="mt-1 text-sm text-slate-600">{runWeekNote(prefs.runs)}</p>
                <ul className="mt-4 space-y-3">
                  {prefs.runs.map((r) => {
                    const rx = runPrescription(r.kind)
                    return (
                      <li key={r.day_index} className="text-sm">
                        <p className="font-medium text-slate-800">
                          {WEEKDAYS[r.day_index]} · {rx.title}
                        </p>
                        <p className="text-slate-600">{rx.effort}</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-500">
                          {rx.steps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ul>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ) : (
              goal && (
                <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
                  <h2 className="text-base font-semibold text-slate-800">Cardio alongside it</h2>
                  <p className="mt-1 text-sm text-slate-600">{cardioAdvice(goal)}</p>
                </div>
              )
            )}

            <details className="group rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
              <summary className="cursor-pointer list-none text-base font-semibold text-slate-800">
                Why the plan looks like this
                <span className="ml-2 text-sm font-normal text-sage-700 group-open:hidden">Show</span>
              </summary>
              <ul className="mt-4 space-y-4">
                {Object.entries(TRAINING_EVIDENCE).map(([key, e]) => (
                  <li key={key} className="text-sm">
                    <p className="text-slate-700">{e.claim}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{e.source}</p>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        )}

        <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
          <h2 className="mb-1 text-base font-semibold text-slate-800">
            {plan ? 'Change your answers' : 'Tell your trainer about you'}
          </h2>
          <p className="mb-6 text-sm text-slate-500">
            {plan
              ? 'Your schedule or goal changed? Update anything below and rebuild.'
              : 'Six quick questions. Your plan and nutrition targets are built as soon as you finish.'}
          </p>
          <TrainerForm defaults={defaults} rebuilding={Boolean(plan)} />
        </section>

        <p className="text-xs text-slate-500">
          General fitness guidance, not medical advice. If you have an injury, a health condition or are pregnant,
          check with a doctor or physical therapist before starting a new program.
        </p>
      </div>
    </>
  )
}
