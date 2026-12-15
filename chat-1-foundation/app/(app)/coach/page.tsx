import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CoachPanel } from '@/components/coach/coach-panel'
import { PageHeader } from '@/components/page-header'
import { PROJECT_INSTRUCTIONS } from '@/lib/coach/project-instructions'
import { buildSummary, type SummaryInput } from '@/lib/coach/summary'
import { APP_TIME_ZONE } from '@/lib/constants'
import { getSessionsSince } from '@/lib/data/coach'
import { getExercises } from '@/lib/data/exercises'
import { getDailyTotals } from '@/lib/data/food'
import { getProgram, getPrograms } from '@/lib/data/programs'
import { getRecentRuns } from '@/lib/data/runs'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'
import { getNutritionTargets, getTrainerPreferences } from '@/lib/data/trainer'
import { addDays, todayIn } from '@/lib/nutrition/logging'

export const metadata: Metadata = { title: 'Coach' }

export default async function CoachPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const today = todayIn(APP_TIME_ZONE)
  // A day early, so a time-zone offset never drops the first day's workouts.
  const since = new Date(`${addDays(today, -28)}T00:00:00Z`).toISOString()
  const [profile, prefs, targets, programs, library, sessions, runs, food] = await Promise.all([
    getCurrentProfile(user.id),
    getTrainerPreferences(),
    getNutritionTargets(),
    getPrograms(),
    getExercises(),
    getSessionsSince(since),
    getRecentRuns(60),
    getDailyTotals(today, 28),
  ])
  const activeId = programs.find((p) => p.is_active)?.id
  const program = activeId ? await getProgram(activeId) : null

  const base: Omit<SummaryInput, 'days'> = {
    today,
    timeZone: APP_TIME_ZONE,
    unit: profile?.unit_preference ?? 'imperial',
    profile: {
      goal: program?.goal ?? profile?.primary_goal ?? null,
      experience: prefs?.experience ?? null,
      sessionMinutes: prefs?.session_minutes ?? null,
      equipment: profile?.available_equipment ?? [],
      weightKg: profile?.weight_kg ?? null,
    },
    targets: targets
      ? { calories: targets.calories, protein_g: targets.protein_g, carbs_g: targets.carbs_g, fats_g: targets.fats_g }
      : null,
    plan: program ? { name: program.name, days: program.days } : null,
    runsPlanned: prefs?.runs ?? [],
    sessions,
    runs,
    food,
    library,
  }

  const exerciseList = [
    'Exercise ids for Unified Wellness change blocks.',
    'id | name | movement | main muscle | equipment',
    ...library.map((e) => `${e.slug} | ${e.name} | ${e.movement_pattern} | ${e.primary_muscle_group} | ${e.equipment_required}`),
  ].join('\n')

  return (
    <>
      <PageHeader
        title="Coach"
        subtitle="Your trainer, nutritionist and reflection companion live in a Claude Project. Send them your week, and bring their changes back here."
      />
      <CoachPanel
        summaries={{ 7: buildSummary({ ...base, days: 7 }), 28: buildSummary({ ...base, days: 28 }) }}
        instructions={PROJECT_INSTRUCTIONS}
        exerciseList={exerciseList}
        hasProgram={Boolean(program)}
      />
      <p className="mt-6 text-xs text-slate-500">
        General fitness and nutrition guidance, not medical advice. If something hurts, stop and check with a doctor
        or physical therapist. If you’re struggling or feel unsafe, call or text 988.
      </p>
    </>
  )
}
