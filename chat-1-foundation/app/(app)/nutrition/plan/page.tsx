import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { RecalculateButton } from '@/components/nutrition/recalculate-button'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'
import { getNutritionTargets } from '@/lib/data/trainer'
import { nutritionInputFromProfile } from '@/lib/nutrition/from-profile'
import { SWAPS, buildMealPlan, proteinPerMeal } from '@/lib/nutrition/meals'
import { GOAL_SUMMARY, NUTRITION_EVIDENCE, referenceWeightKg } from '@/lib/nutrition/targets'
import { GOAL_OPTIONS } from '@/lib/onboarding/options'

export const metadata: Metadata = { title: 'Targets and meal guidance' }

const OZ_PER_G = 1 / 28.3495

export default async function NutritionPlanPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const [profile, targets] = await Promise.all([getCurrentProfile(user.id), getNutritionTargets()])
  const imperial = profile?.unit_preference !== 'metric'
  const grams = (g: number) => (imperial ? `${g} g (${(g * OZ_PER_G).toFixed(1)} oz)` : `${g} g`)

  if (!targets) {
    const check = profile ? nutritionInputFromProfile(profile) : null
    return (
      <>
        <BackLink href="/nutrition">Today</BackLink>
        <PageHeader title="Targets and meal guidance" subtitle="What to aim for each day, and one way to get there." />
        <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm md:p-8">
          <h2 className="text-base font-semibold text-slate-800">Get your daily targets</h2>
          <p className="text-sm text-slate-600">
            Your personal trainer works out calories, protein, carbs and fat from your body, activity and goal, then
            shows you how to split them across your meals.
          </p>
          {check && !check.ok ? (
            <p className="text-sm text-amber-800">To calculate them we still need your {check.missing.join(', ')}.</p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Link
              href="/fitness/trainer"
              className="inline-flex items-center justify-center rounded-xl bg-sage-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-sage-700"
            >
              Build my training and nutrition plan
            </Link>
            {check?.ok && <RecalculateButton label="Just set my nutrition targets" />}
          </div>
        </section>
      </>
    )
  }

  const meals = buildMealPlan(targets)
  const weight = profile?.weight_kg ? Number(profile.weight_kg) : null
  const refWeight = weight && profile?.height_cm ? referenceWeightKg(weight, Number(profile.height_cm)) : weight
  const perMeal = refWeight ? proteinPerMeal(refWeight) : Math.round(targets.protein_g / 4 / 5) * 5
  const goal = targets.goal
  const goalLabel = GOAL_OPTIONS.find((g) => g.value === goal)?.label
  const macroKcal = targets.protein_g * 4 + targets.carbs_g * 4 + targets.fats_g * 9
  const share = (kcal: number) => Math.round((kcal / macroKcal) * 100)
  const adjustment = targets.maintenance_kcal ? targets.calories - targets.maintenance_kcal : null

  return (
    <>
      <BackLink href="/nutrition">Today</BackLink>
      <PageHeader title="Targets and meal guidance" subtitle="What to aim for each day, and one way to get there." />

      <div className="space-y-8">
        <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-sage-700">
            Daily targets{goalLabel ? ` · ${goalLabel}` : ''}
          </p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-800">
            {targets.calories.toLocaleString('en-US')} <span className="text-base font-normal text-slate-500">kcal</span>
          </p>
          {goal && <p className="mt-1 text-sm text-slate-600">{GOAL_SUMMARY[goal]}</p>}

          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Protein', value: `${targets.protein_g} g`, note: `${share(targets.protein_g * 4)}% of calories` },
              { label: 'Carbs', value: `${targets.carbs_g} g`, note: `${share(targets.carbs_g * 4)}% of calories` },
              { label: 'Fat', value: `${targets.fats_g} g`, note: `${share(targets.fats_g * 9)}% of calories` },
              { label: 'Fiber', value: `${targets.fiber_g ?? 30} g`, note: 'or more' },
            ].map((m) => (
              <div key={m.label} className="rounded-2xl bg-stone-50 p-3">
                <dt className="text-xs text-slate-500">{m.label}</dt>
                <dd className="text-lg font-semibold tabular-nums text-slate-800">{m.value}</dd>
                <dd className="text-xs text-slate-500">{m.note}</dd>
              </div>
            ))}
          </dl>

          {targets.bmr_kcal && targets.maintenance_kcal && (
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              How we got here: your body uses about {targets.bmr_kcal.toLocaleString('en-US')} kcal at rest, about{' '}
              {targets.maintenance_kcal.toLocaleString('en-US')} kcal on a typical day with your activity
              {adjustment
                ? `, then ${adjustment > 0 ? '+' : '−'}${Math.abs(adjustment).toLocaleString('en-US')} kcal for your goal`
                : ''}
              .{weight ? ` Aim for about ${(weight * 0.035).toFixed(1)} L of water a day, more on training days.` : ''}
            </p>
          )}
          <div className="mt-4">
            <RecalculateButton />
          </div>
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-800">Meal guidance</h2>
            <p className="text-sm text-slate-500">
              Aim for about {perMeal} g of protein at each main meal. Here is one way to hit today&apos;s targets; swap
              foods freely within each group.
            </p>
          </div>

          <ul className="space-y-3">
            {meals.map((meal) => (
              <li key={meal.name} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <h3 className="text-sm font-semibold text-slate-800">{meal.name}</h3>
                  <span className="text-xs tabular-nums text-slate-500">
                    ~{meal.actual.kcal} kcal · P {meal.actual.protein} g · C {meal.actual.carbs} g · F{' '}
                    {meal.actual.fat} g
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-sm">
                  {meal.portions.map((p) => (
                    <li key={p.name} className="flex justify-between gap-3">
                      <span className="text-slate-700">{p.name}</span>
                      <span className="shrink-0 tabular-nums text-slate-500">{grams(p.grams)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-slate-500">{meal.tip}</p>
              </li>
            ))}
          </ul>

          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-800">Easy swaps</h3>
            <dl className="mt-2 space-y-2 text-sm">
              {SWAPS.map((s) => (
                <div key={s.group}>
                  <dt className="font-medium text-slate-700">{s.group}</dt>
                  <dd className="text-slate-600">{s.options}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-3xl border border-sage-200 bg-sage-50 p-5">
            <h3 className="text-sm font-semibold text-sage-900">On training days</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-sage-900">
              <li>Eat a meal with carbs and protein 1 to 3 hours before you lift, or a smaller snack closer to it.</li>
              <li>Have a protein-rich meal within a couple of hours after. Exact timing matters less than the daily total.</li>
              <li>Drink water through the session, more in the heat or on long runs.</li>
            </ul>
          </div>
        </section>

        <details className="group rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
          <summary className="cursor-pointer list-none text-base font-semibold text-slate-800">
            The science behind your numbers
            <span className="ml-2 text-sm font-normal text-sage-700 group-open:hidden">Show</span>
          </summary>
          <ul className="mt-4 space-y-4">
            {Object.entries(NUTRITION_EVIDENCE).map(([key, e]) => (
              <li key={key} className="text-sm">
                <p className="text-slate-700">{e.claim}</p>
                <p className="mt-0.5 text-xs text-slate-500">{e.source}</p>
              </li>
            ))}
          </ul>
        </details>

        <p className="text-xs text-slate-500">
          Estimates to start from, not medical advice. Adjust by about 100 to 200 kcal if your weight trend over 2 to 3
          weeks isn&apos;t moving the way you want. If you are pregnant, have diabetes, kidney disease or a history of
          disordered eating, talk to a doctor or registered dietitian first.
        </p>
      </div>
    </>
  )
}
