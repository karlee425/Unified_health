import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight, MessageCircle } from 'lucide-react'
import { ReadinessHero } from '@/components/today/readiness-hero'
import { APP_TIME_ZONE } from '@/lib/constants'
import { getFoodLogs } from '@/lib/data/food'
import { getProgram, getPrograms } from '@/lib/data/programs'
import { getCurrentUser } from '@/lib/data/session'
import { getNutritionTargets, getTrainerPreferences } from '@/lib/data/trainer'
import { getWhoopDays } from '@/lib/data/wearables'
import { getOpenSession } from '@/lib/data/workouts'
import { sumMacros, todayIn } from '@/lib/nutrition/logging'
import { RUN_KIND_LABELS } from '@/lib/fitness/runs'

export const metadata: Metadata = { title: 'Today' }

const card = 'flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4'

function Row({ href, title, sub }: { href: string; title: string; sub: string }) {
  return (
    <Link href={href} className={card}>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-slate-800">{title}</span>
        <span className="block text-sm text-slate-500">{sub}</span>
      </span>
      <ChevronRight className="h-5 w-5 text-slate-500" aria-hidden />
    </Link>
  )
}

export default async function TodayPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const today = todayIn(APP_TIME_ZONE)
  const [{ days }, programs, open, prefs, targets, logs] = await Promise.all([
    getWhoopDays(user.id),
    getPrograms(),
    getOpenSession(),
    getTrainerPreferences(),
    getNutritionTargets(),
    getFoodLogs(today),
  ])
  const activeId = programs.find((p) => p.is_active)?.id
  const program = activeId ? await getProgram(activeId) : null

  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7 // 0 = Monday
  const workout = program?.days.find((d) => d.day_index === weekday)
  const run = prefs?.runs?.find((r) => r.day_index === weekday)
  const runText = run ? `${RUN_KIND_LABELS[run.kind]} run` : null
  const plan = open
    ? { href: `/fitness/session/${open.id}`, title: open.workout_name, sub: 'In progress. Pick up where you left off.' }
    : workout
      ? { href: '/fitness', title: workout.name, sub: [`${workout.targets.length} exercises`, runText].filter(Boolean).join(' · ') }
      : { href: '/fitness', title: runText ?? 'Rest day', sub: 'See your week' }

  const protein = Math.round(sumMacros(logs).protein_g)
  const target = targets?.protein_g ?? null
  const pct = target ? Math.min(100, (protein / target) * 100) : 0

  return (
    <div className="space-y-3">
      {days.length > 0 ? (
        <ReadinessHero days={days} />
      ) : (
        <p className={card}>No wearable data for this account yet.</p>
      )}
      <Row {...plan} />
      <Link href="/nutrition" className="block rounded-2xl border border-stone-200 bg-white p-4">
        <span className="flex justify-between text-sm">
          <span className="text-slate-700">Protein</span>
          <span className="tabular-nums text-slate-500">{target ? `${protein} of ${target} g` : `${protein} g`}</span>
        </span>
        <span className="mt-2 block h-2 overflow-hidden rounded-full bg-stone-200">
          <span className="block h-full rounded-full bg-emerald-400" style={{ width: `${pct}%` }} />
        </span>
      </Link>
      <Row href="/mind" title="How are you feeling?" sub="Quick check-in" />
      <Link href="/coach" className="flex items-center justify-center gap-2 rounded-2xl bg-sage-600 p-3.5 font-semibold text-white">
        <MessageCircle className="h-5 w-5" aria-hidden />
        Talk to coach
      </Link>
    </div>
  )
}
