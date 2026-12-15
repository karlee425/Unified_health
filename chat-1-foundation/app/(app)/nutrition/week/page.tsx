import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BackLink } from '@/components/back-link'
import { PageHeader } from '@/components/page-header'
import { GroceryList } from '@/components/nutrition/grocery-list'
import { MakePlanButton } from '@/components/nutrition/make-plan-button'
import { PlannedMeal } from '@/components/nutrition/planned-meal'
import { APP_TIME_ZONE } from '@/lib/constants'
import { getMealPlan, getPlanInputs } from '@/lib/data/food'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'
import { addDays, MEAL_SLOTS, todayIn } from '@/lib/nutrition/logging'
import { dayTotals, groceryList, weekStartOf } from '@/lib/nutrition/meal-plan'
import { cx } from '@/lib/utils'

export const metadata: Metadata = { title: 'Meal plan' }

const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' })

export default async function WeekPlanPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const today = todayIn(APP_TIME_ZONE)
  const thisWeek = weekStartOf(today)
  const nextWeek = addDays(thisWeek, 7)
  const week = (await searchParams).week === nextWeek ? nextWeek : thisWeek

  const [plan, inputs, profile] = await Promise.all([getMealPlan(week), getPlanInputs(), getCurrentProfile(user.id)])
  const range = `${fmt(week, { month: 'short', day: 'numeric' })} – ${fmt(addDays(week, 6), { month: 'short', day: 'numeric' })}`

  return (
    <>
      <BackLink href="/nutrition">Today</BackLink>
      <PageHeader title="Meal plan" subtitle="A week of meals sized to your targets, from your recipes and saved meals." />

      <div className="space-y-6">
        <nav aria-label="Week" className="flex gap-2">
          {[
            { href: '/nutrition/week', label: 'This week', active: week === thisWeek },
            { href: `/nutrition/week?week=${nextWeek}`, label: 'Next week', active: week === nextWeek },
          ].map((t) => (
            <Link
              key={t.label}
              href={t.href}
              className={cx(
                'rounded-full border px-3.5 py-1.5 text-sm',
                t.active ? 'border-sage-600 bg-sage-600 text-white' : 'border-stone-300 bg-white text-slate-700'
              )}
            >
              {t.label}
            </Link>
          ))}
          <span className="self-center text-sm text-slate-500">{range}</span>
        </nav>

        {!inputs ? (
          <section className="rounded-3xl border border-sage-200 bg-sage-50 p-5 text-sm text-sage-900">
            The plan sizes every meal to your daily targets, so set those first.{' '}
            <Link href="/nutrition/plan" className="font-medium underline">
              Set my targets
            </Link>
          </section>
        ) : !plan ? (
          <section className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
            <h2 className="text-base font-semibold text-slate-800">No plan for this week yet</h2>
            <p className="text-sm text-slate-600">
              It picks a breakfast, lunch, dinner and snack for each day, using your{' '}
              {inputs.recipes.length} {inputs.recipes.length === 1 ? 'recipe' : 'recipes'} and{' '}
              {inputs.savedMeals.length} saved {inputs.savedMeals.length === 1 ? 'meal' : 'meals'} first and simple
              built-in dishes to fill the gaps. Dinner leftovers become the next day&apos;s lunch. Swap anything you
              don&apos;t fancy.
            </p>
            <MakePlanButton weekStart={week} />
          </section>
        ) : (
          <>
            <ul className="space-y-3">
              {plan.days.map((day, i) => {
                const t = dayTotals(day)
                const isToday = day.date === today
                return (
                  <li
                    key={day.date}
                    id={isToday ? 'today' : undefined}
                    className={cx(
                      'rounded-3xl border bg-white p-4 shadow-sm md:p-5',
                      isToday ? 'border-sage-400' : 'border-stone-200'
                    )}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <h2 className="text-sm font-semibold text-slate-800">
                        {fmt(day.date, { weekday: 'long', month: 'short', day: 'numeric' })}
                        {isToday && <span className="ml-2 text-xs font-medium text-sage-700">Today</span>}
                      </h2>
                      <span className="text-xs tabular-nums text-slate-500">
                        {t.calories.toLocaleString('en-US')} / {inputs.targets.calories.toLocaleString('en-US')} kcal ·
                        P {t.protein_g} / {inputs.targets.protein_g} g
                      </span>
                    </div>
                    <ul className="mt-1 divide-y divide-stone-100">
                      {MEAL_SLOTS.map((slot) => (
                        <PlannedMeal
                          key={slot}
                          weekStart={week}
                          day={i}
                          slot={slot}
                          item={day.meals[slot].item}
                          canSwap
                          canLog={day.date <= today}
                          imperial={profile?.unit_preference !== 'metric'}
                        />
                      ))}
                    </ul>
                  </li>
                )
              })}
            </ul>

            <details className="group rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6" open>
              <summary className="cursor-pointer list-none text-base font-semibold text-slate-800">
                Grocery list
                <span className="ml-2 text-sm font-normal text-sage-700 group-open:hidden">Show</span>
              </summary>
              <div className="mt-4">
                <GroceryList
                  weekStart={week}
                  list={groceryList(plan, inputs)}
                  imperial={profile?.unit_preference !== 'metric'}
                />
              </div>
            </details>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Added recipes or saved meals since planning? Start over to include them.
              </p>
              <MakePlanButton weekStart={week} replace />
            </div>
          </>
        )}
      </div>
    </>
  )
}
