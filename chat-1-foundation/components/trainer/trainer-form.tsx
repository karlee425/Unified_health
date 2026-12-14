'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { generatePlan } from '@/app/(app)/fitness/trainer/actions'
import { Button, ChoiceCard, Notice, SegmentedControl } from '@/components/ui/form'
import { WEEKDAYS } from '@/lib/fitness/program'
import { EQUIPMENT_OPTIONS, GOAL_OPTIONS, type Equipment, type PrimaryGoal } from '@/lib/onboarding/options'
import {
  EMPHASIS_OPTIONS,
  EXPERIENCE_OPTIONS,
  SESSION_OPTIONS,
  TRAINING_DAYS,
  type Emphasis,
  type ExperienceLevel,
  type SessionMinutes,
} from '@/lib/trainer/options'
import { cx } from '@/lib/utils'

export interface TrainerDefaults {
  goal: PrimaryGoal | ''
  experience: ExperienceLevel | ''
  emphasis: Emphasis
  session_minutes: SessionMinutes
  training_days: number[]
  equipment: Equipment[]
}

export function TrainerForm({ defaults, rebuilding }: { defaults: TrainerDefaults; rebuilding: boolean }) {
  const [draft, setDraft] = useState(defaults)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function update<K extends keyof TrainerDefaults>(key: K, value: TrainerDefaults[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
    setMessage(null)
  }

  function toggleDay(day: number) {
    update(
      'training_days',
      draft.training_days.includes(day) ? draft.training_days.filter((d) => d !== day) : [...draft.training_days, day]
    )
  }

  function toggleEquipment(item: Equipment) {
    update(
      'equipment',
      draft.equipment.includes(item) ? draft.equipment.filter((e) => e !== item) : [...draft.equipment, item]
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!draft.goal) return setMessage('Pick a goal.')
    if (!draft.experience) return setMessage('Pick how much lifting experience you have.')

    startTransition(async () => {
      const result = await generatePlan(draft)
      // On success the action redirects, so we only land here on a problem.
      if (result?.error) setMessage(result.error)
    })
  }

  const dayCount = draft.training_days.length

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      <fieldset className="space-y-2.5">
        <legend className="mb-1 text-sm font-medium text-slate-700">What are you training for?</legend>
        {GOAL_OPTIONS.map((o) => (
          <ChoiceCard
            key={o.value}
            type="radio"
            name="goal"
            checked={draft.goal === o.value}
            onChange={() => update('goal', o.value)}
            title={o.label}
            description={o.description}
          />
        ))}
      </fieldset>

      <fieldset className="space-y-2.5">
        <legend className="mb-1 text-sm font-medium text-slate-700">Lifting experience</legend>
        {EXPERIENCE_OPTIONS.map((o) => (
          <ChoiceCard
            key={o.value}
            type="radio"
            name="experience"
            checked={draft.experience === o.value}
            onChange={() => update('experience', o.value)}
            title={o.label}
            description={o.description}
          />
        ))}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Which days can you train?</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((name, i) => {
            const on = draft.training_days.includes(i)
            return (
              <button
                key={name}
                type="button"
                aria-pressed={on}
                aria-label={name}
                onClick={() => toggleDay(i)}
                className={cx(
                  'rounded-xl border py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-300',
                  on ? 'border-sage-600 bg-sage-600 text-white' : 'border-stone-300 bg-white text-slate-600 hover:bg-stone-50'
                )}
              >
                {name.slice(0, 3)}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-slate-500">
          {dayCount < TRAINING_DAYS.min
            ? `Pick ${TRAINING_DAYS.min} to ${TRAINING_DAYS.max} days.`
            : dayCount > TRAINING_DAYS.max
              ? 'Keep at least one full rest day each week.'
              : dayCount <= 3
                ? `${dayCount} days: full-body sessions, so each muscle still gets trained about twice a week.`
                : dayCount <= 5
                  ? `${dayCount} days: an upper / lower split${dayCount === 5 ? ' plus one focus day' : ''}.`
                  : '6 days: push / pull / legs, twice through.'}
        </p>
      </fieldset>

      <SegmentedControl
        label="Time per session"
        options={SESSION_OPTIONS}
        value={String(draft.session_minutes) as `${SessionMinutes}`}
        onChange={(v) => update('session_minutes', Number(v) as SessionMinutes)}
        hint="Including a 5-minute warm-up. Shorter sessions keep the main lifts and trim the extras."
      />

      <fieldset className="space-y-2.5">
        <legend className="mb-1 text-sm font-medium text-slate-700">Focus</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {EMPHASIS_OPTIONS.map((o) => (
            <ChoiceCard
              key={o.value}
              type="radio"
              name="emphasis"
              checked={draft.emphasis === o.value}
              onChange={() => update('emphasis', o.value)}
              title={o.label}
              description={o.description}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2.5">
        <legend className="mb-1 text-sm font-medium text-slate-700">Equipment you can use</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {EQUIPMENT_OPTIONS.map((o) => (
            <ChoiceCard
              key={o.value}
              type="checkbox"
              name="equipment"
              checked={draft.equipment.includes(o.value)}
              onChange={() => toggleEquipment(o.value)}
              title={o.label}
            />
          ))}
        </div>
      </fieldset>

      {message && <Notice>{message}</Notice>}

      <div className="space-y-2">
        <Button type="submit" className="w-full sm:w-auto" disabled={pending}>
          {pending ? 'Building your plan…' : rebuilding ? 'Rebuild my plan' : 'Build my plan'}
        </Button>
        {rebuilding && (
          <p className="text-xs text-slate-500">
            Rebuilding makes a new current program. Your old one and all your logged workouts stay.
          </p>
        )}
      </div>
    </form>
  )
}
