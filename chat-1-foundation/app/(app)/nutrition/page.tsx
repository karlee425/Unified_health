import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Hand, Target } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { DayLog } from '@/components/nutrition/day-log'
import { DaySummary } from '@/components/nutrition/day-summary'
import { PlannedMeal } from '@/components/nutrition/planned-meal'
import { QuickLog } from '@/components/nutrition/quick-log'
import { isAiConfigured } from '@/lib/ai/meal-estimate'
import { APP_TIME_ZONE } from '@/lib/constants'
import { getDailyTotals, getFoodLogs, getMealPlan, getSavedMeals } from '@/lib/data/food'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'
import { getNutritionTargets } from '@/lib/data/trainer'
import {
  addDays,
  pickDate,
  remaining,
  sumMacros,
  suggestTopUps,
  targetsAsPortions,
  MEAL_SLOTS,
  todayIn,
  weeklyCheck,
  type MealSlot,
} from '@/lib/nutrition/logging'
import { weekStartOf } from '@/lib/nutrition/meal-plan'

export const metadata: Metadata = { title: 'Nutrition' }

function slotForNow(): MealSlot {
  const hour = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: APP_TIME_ZONE }))
  if (hour < 11) return 'breakfast'
  if (hour < 15) return 'lunch'
  if (hour >= 17 && hour < 22) return 'dinner'
  return 'snack'
}

function dayLabel(date: string, today: string): string {
  if (date === today) return 'Today'
  if (date === addDays(today, -1)) return 'Yesterday'
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export default async function NutritionTodayPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const today = todayIn(APP_TIME_ZONE)
  const date = pickDate((await searchParams).date, today)
  const isToday = date === today

  const planWeek = weekStartOf(date)
  const [targets, logs, savedMeals, week, plan] = await Promise.all([
    getNutritionTargets(),
    getFoodLogs(date),
    getSavedMeals(),
    getDailyTotals(date, 7),
    getMealPlan(planWeek),
  ])
  const profile = await getCurrentProfile(user.id)
  const planDayIndex = plan ? plan.days.findIndex((d) => d.date === date) : -1
  const planDay = planDayIndex >= 0 ? plan!.days[planDayIndex] : null

  const eaten = sumMacros(logs)
  const left = targets ? remaining(targets, eaten) : null
  const topUps = isToday && left && logs.length > 0 ? suggestTopUps(left) : []
  const check = targets ? weeklyCheck(week, targets, targets.goal) : null
  const hands = targets ? targetsAsPortions(targets) : null

  return (
    <>
      <PageHeader title="Nutrition" subtitle="Log loosely, aim for protein, and let the week average out." />

      <div className="space-y-6">
        <nav aria-label="Day" className="flex items-center justify-between">
          <Link
            href={`/nutrition?date=${addDays(date, -1)}`}
            className="inline-flex items-center gap-1 rounded-xl px-2 py-1.5 text-sm text-slate-500 hover:bg-stone-100"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden /> Earlier
          </Link>
          <p className="text-sm font-semibold text-slate-800">{dayLabel(date, today)}</p>
          {isToday ? (
            <span className="w-16" />
          ) : (
            <Link
              href={addDays(date, 1) === today ? '/nutrition' : `/nutrition?date=${addDays(date, 1)}`}
              className="inline-flex items-center gap-1 rounded-xl px-2 py-1.5 text-sm text-slate-500 hover:bg-stone-100"
            >
              Later <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </nav>

        {!targets && (
          <div className="rounded-3xl border border-sage-200 bg-sage-50 p-5 text-sm text-sage-900">
            Logging works now. To see how each day measures up,{' '}
            <Link href="/nutrition/plan" className="font-medium underline">
              set your daily targets
            </Link>
            .
          </div>
        )}

        <DaySummary eaten={eaten} targets={targets} />

        {topUps.length > 0 && left && (
          <section className="rounded-3xl border border-sage-200 bg-sage-50 p-5">
            <h2 className="text-sm font-semibold text-sage-900">Easy ways to close the {Math.round(left.protein_g)} g protein gap</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-sage-900">
              {topUps.map((t) => (
                <li key={t.name} className="flex justify-between gap-3">
                  <span>
                    {t.name}, {t.serving}
                  </span>
                  <span className="shrink-0 tabular-nums text-sage-800">
                    {t.protein_g} g · {t.calories} kcal
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {planDay && (
          <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-800">On the plan</h2>
              <Link href="/nutrition/week" className="text-sm text-sage-700 hover:text-sage-800">
                Whole week
              </Link>
            </div>
            <p className="text-sm text-slate-500">Ate it? Tap Log. Ate something else? Log that below instead.</p>
            <ul className="mt-1 divide-y divide-stone-100">
              {MEAL_SLOTS.map((slot) => (
                <PlannedMeal
                  key={slot}
                  weekStart={planWeek}
                  day={planDayIndex}
                  slot={slot}
                  item={planDay.meals[slot].item}
                  canSwap={false}
                  canLog
                  imperial={profile?.unit_preference !== 'metric'}
                />
              ))}
            </ul>
          </section>
        )}

        <QuickLog
          key={date}
          date={date}
          defaultSlot={isToday ? slotForNow() : 'dinner'}
          savedMeals={savedMeals}
          aiEnabled={isAiConfigured()}
        />

        <DayLog logs={logs} />

        {check && (
          <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
            <h2 className="text-base font-semibold text-slate-800">This week</h2>
            {check.daysLogged === 0 ? (
              <p className="mt-1 text-sm text-slate-500">Log a few days and the weekly picture shows up here.</p>
            ) : (
              <>
                <p className="mt-1 text-sm text-slate-600 tabular-nums">
                  On the {check.daysLogged} {check.daysLogged === 1 ? 'day' : 'days'} you logged: about{' '}
                  {check.average.calories.toLocaleString('en-US')} kcal and {check.average.protein_g} g protein a day.
                </p>
                <div className="mt-3 flex gap-1" aria-hidden>
                  {week.map((d) => (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                      <div className="flex h-16 w-full items-end overflow-hidden rounded-lg bg-stone-100">
                        <div
                          className="w-full rounded-lg bg-sage-500"
                          style={{ height: `${Math.min(d.protein_g / targets!.protein_g, 1) * 100}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'narrow', timeZone: 'UTC' })}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-400">Protein each day against your target.</p>
              </>
            )}
            {check.nudge && (
              <p
                className={
                  check.tone === 'gentle'
                    ? 'mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900'
                    : 'mt-3 rounded-2xl bg-sage-50 p-3 text-sm text-sage-900'
                }
              >
                {check.nudge}
              </p>
            )}
          </section>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/nutrition/plan"
            className="flex items-center gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-stone-300"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sage-100 text-sage-700">
              <Target className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-800">Targets and meal guidance</span>
              <span className="block text-sm text-slate-500">How your numbers were set, and a sample day</span>
            </span>
          </Link>
          <Link
            href="/nutrition/week"
            className="flex items-center gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-stone-300"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sage-100 text-sage-700">
              <CalendarDays className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-800">Meal plan</span>
              <span className="block text-sm text-slate-500">
                {plan ? 'This week, with a grocery list' : 'Plan the week and get a grocery list'}
              </span>
            </span>
          </Link>
          <Link
            href="/nutrition/recipes"
            className="flex items-center gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-stone-300"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sage-100 text-sage-700">
              <BookOpen className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-800">Recipes</span>
              <span className="block text-sm text-slate-500">How much of a dish fits each meal</span>
            </span>
          </Link>
          {hands && (
            <div className="flex items-center gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-stone-100 text-slate-600">
                <Hand className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 text-sm text-slate-600">
                <span className="block font-semibold text-slate-800">Your day in hands</span>
                About {hands.protein} palms protein, {hands.carbs} cupped hands carbs, {hands.veg} fists veg,{' '}
                {hands.fats} thumbs fats.
              </span>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
