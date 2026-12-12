'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { saveOnboarding } from '@/app/onboarding/actions'
import { Button, ChoiceCard, Notice, SegmentedControl, TextField } from '@/components/ui/form'
import {
  ACTIVITY_OPTIONS,
  EQUIPMENT_OPTIONS,
  GOAL_OPTIONS,
  SEX_OPTIONS,
  UNIT_OPTIONS,
  type ActivityLevel,
  type BiologicalSex,
  type Equipment,
  type PrimaryGoal,
  type UnitPreference,
} from '@/lib/onboarding/options'
import {
  HEIGHT_CM_RANGE,
  MAX_AGE,
  MIN_AGE,
  WEIGHT_KG_RANGE,
  ageFromDob,
} from '@/lib/onboarding/rules'
import { cmToFtIn, ftInToCm, kgToLb, lbToKg, round1 } from '@/lib/units'
import { cx } from '@/lib/utils'

interface Draft {
  fullName: string
  unit: UnitPreference
  dob: string
  sex: BiologicalSex | ''
  heightCm: string
  heightFt: string
  heightIn: string
  weightKg: string
  weightLb: string
  activity: ActivityLevel | ''
  goal: PrimaryGoal | ''
  equipment: Equipment[]
}

const STEPS = [
  { title: 'The basics', blurb: 'Let’s start with your name and how you like to measure things.' },
  { title: 'Your body', blurb: 'These help us set realistic starting points. You can update them anytime.' },
  { title: 'Your focus', blurb: 'How active you are, and what you’d like to work toward.' },
  { title: 'Your equipment', blurb: 'We’ll build around what you actually have access to.' },
] as const

const LAST_STEP = STEPS.length - 1

/** Convert whatever is typed in the current unit to metric; null if incomplete or not a number. */
function resolveBody(d: Draft): { heightCm: number | null; weightKg: number | null } {
  const num = (s: string) => (s.trim() === '' ? null : Number.isFinite(Number(s)) ? Number(s) : null)

  if (d.unit === 'metric') {
    return { heightCm: num(d.heightCm), weightKg: num(d.weightKg) }
  }

  const ft = num(d.heightFt)
  const inches = d.heightIn.trim() === '' ? 0 : num(d.heightIn)
  const lb = num(d.weightLb)
  return {
    heightCm: ft === null || inches === null ? null : ftInToCm(ft, inches),
    weightKg: lb === null ? null : lbToKg(lb),
  }
}

function validateStep(step: number, d: Draft): string | null {
  if (step === 0) {
    if (!d.fullName.trim()) return 'What should we call you?'
  }

  if (step === 1) {
    const age = ageFromDob(d.dob)
    if (!d.dob) return 'Could you add your date of birth? It helps tailor your targets.'
    if (age === null || age > MAX_AGE) return 'That date doesn’t look quite right. Mind double-checking it?'
    if (age < MIN_AGE) return `This app is built for adults ${MIN_AGE} and over for now.`
    if (!d.sex) return 'Please choose an option for biological sex. It’s used for metabolic calculations.'

    const { heightCm, weightKg } = resolveBody(d)
    if (heightCm === null || heightCm < HEIGHT_CM_RANGE.min || heightCm > HEIGHT_CM_RANGE.max)
      return 'Could you double-check your height?'
    if (weightKg === null || weightKg < WEIGHT_KG_RANGE.min || weightKg > WEIGHT_KG_RANGE.max)
      return 'Could you double-check your weight?'
  }

  if (step === 2) {
    if (!d.activity) return 'Pick the activity level that fits your typical week best.'
    if (!d.goal) return 'Choose the goal that matters most right now. You can change it later.'
  }

  if (step === 3) {
    if (d.equipment.length === 0) return 'Pick at least one option. Bodyweight always counts.'
  }

  return null
}

export function OnboardingWizard({ initialName }: { initialName: string }) {
  const [step, setStep] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [draft, setDraft] = useState<Draft>({
    fullName: initialName,
    unit: 'imperial',
    dob: '',
    sex: '',
    heightCm: '',
    heightFt: '',
    heightIn: '',
    weightKg: '',
    weightLb: '',
    activity: '',
    goal: '',
    equipment: ['bodyweight'],
  })

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
    setMessage(null)
  }

  /** Switching units converts anything already typed so nothing is lost. */
  function switchUnit(next: UnitPreference) {
    setDraft((d) => {
      if (d.unit === next) return d
      const { heightCm, weightKg } = resolveBody(d)
      const out: Draft = { ...d, unit: next }

      if (next === 'metric') {
        out.heightCm = heightCm === null ? '' : String(round1(heightCm))
        out.weightKg = weightKg === null ? '' : String(round1(weightKg))
      } else {
        if (heightCm === null) {
          out.heightFt = ''
          out.heightIn = ''
        } else {
          const { feet, inches } = cmToFtIn(heightCm)
          out.heightFt = String(feet)
          out.heightIn = String(inches)
        }
        out.weightLb = weightKg === null ? '' : String(round1(kgToLb(weightKg)))
      }
      return out
    })
    setMessage(null)
  }

  function toggleEquipment(item: Equipment) {
    setDraft((d) => ({
      ...d,
      equipment: d.equipment.includes(item) ? d.equipment.filter((e) => e !== item) : [...d.equipment, item],
    }))
    setMessage(null)
  }

  function submit() {
    const { heightCm, weightKg } = resolveBody(draft)
    if (heightCm === null || weightKg === null || !draft.sex || !draft.activity || !draft.goal) {
      setMessage('Something is missing. Please step back and check your answers.')
      return
    }

    startTransition(async () => {
      const result = await saveOnboarding({
        fullName: draft.fullName,
        unitPreference: draft.unit,
        dob: draft.dob,
        biologicalSex: draft.sex,
        heightCm,
        weightKg,
        activityLevel: draft.activity,
        primaryGoal: draft.goal,
        availableEquipment: draft.equipment,
      })
      // On success the action redirects to /dashboard, so we only land here on a problem.
      if (result?.error) setMessage(result.error)
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const problem = validateStep(step, draft)
    if (problem) {
      setMessage(problem)
      return
    }
    setMessage(null)

    if (step < LAST_STEP) {
      setStep(step + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      submit()
    }
  }

  function goBack() {
    setMessage(null)
    setStep((s) => Math.max(0, s - 1))
  }

  const current = STEPS[step]

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Progress */}
      <div className="space-y-3">
        <div className="flex gap-1.5" aria-hidden>
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={cx(
                'h-1.5 flex-1 rounded-full transition-colors',
                i <= step ? 'bg-sage-500' : 'bg-stone-200'
              )}
            />
          ))}
        </div>
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Step {step + 1} of {STEPS.length}
        </p>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-800">{current.title}</h1>
          <p className="text-sm text-slate-500">{current.blurb}</p>
        </div>
      </div>

      {/* Step 1 · basics */}
      {step === 0 && (
        <div className="space-y-5">
          <TextField
            label="Full name"
            name="name"
            autoComplete="name"
            placeholder="Your name"
            value={draft.fullName}
            onChange={(e) => update('fullName', e.target.value)}
            autoFocus
          />
          <SegmentedControl
            label="Units"
            options={UNIT_OPTIONS}
            value={draft.unit}
            onChange={switchUnit}
            hint="Used for how we show height, weight and loads. Everything is stored consistently either way."
          />
        </div>
      )}

      {/* Step 2 · biometrics */}
      {step === 1 && (
        <div className="space-y-5">
          <TextField
            label="Date of birth"
            type="date"
            name="bday"
            autoComplete="bday"
            value={draft.dob}
            onChange={(e) => update('dob', e.target.value)}
          />

          <SegmentedControl
            label="Biological sex"
            options={SEX_OPTIONS}
            value={draft.sex}
            onChange={(v) => update('sex', v)}
            hint="Used only for metabolic calculations like your nutrition targets."
          />

          {draft.unit === 'imperial' ? (
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-slate-700">Height</span>
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label="Feet"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={8}
                  step={1}
                  placeholder="5"
                  value={draft.heightFt}
                  onChange={(e) => update('heightFt', e.target.value)}
                />
                <TextField
                  label="Inches"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={11.9}
                  step="any"
                  placeholder="8"
                  value={draft.heightIn}
                  onChange={(e) => update('heightIn', e.target.value)}
                />
              </div>
            </div>
          ) : (
            <TextField
              label="Height (cm)"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="172"
              value={draft.heightCm}
              onChange={(e) => update('heightCm', e.target.value)}
            />
          )}

          {draft.unit === 'imperial' ? (
            <TextField
              label="Weight (lb)"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="160"
              value={draft.weightLb}
              onChange={(e) => update('weightLb', e.target.value)}
            />
          ) : (
            <TextField
              label="Weight (kg)"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="72"
              value={draft.weightKg}
              onChange={(e) => update('weightKg', e.target.value)}
            />
          )}
        </div>
      )}

      {/* Step 3 · activity + goal */}
      {step === 2 && (
        <div className="space-y-7">
          <fieldset className="space-y-2.5">
            <legend className="mb-1 text-sm font-medium text-slate-700">Typical activity level</legend>
            {ACTIVITY_OPTIONS.map((o) => (
              <ChoiceCard
                key={o.value}
                type="radio"
                name="activity"
                checked={draft.activity === o.value}
                onChange={() => update('activity', o.value)}
                title={o.label}
                description={o.description}
              />
            ))}
          </fieldset>

          <fieldset className="space-y-2.5">
            <legend className="mb-1 text-sm font-medium text-slate-700">Primary goal</legend>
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
        </div>
      )}

      {/* Step 4 · equipment */}
      {step === 3 && (
        <fieldset className="space-y-3">
          <legend className="sr-only">Available equipment</legend>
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
          <p className="text-xs text-slate-500">Select everything you can use. You can change this anytime.</p>
        </fieldset>
      )}

      {message && <Notice>{message}</Notice>}

      <div className="flex items-center justify-between gap-3 pt-1">
        {step > 0 ? (
          <Button variant="ghost" onClick={goBack} disabled={pending}>
            Back
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : step === LAST_STEP ? 'Finish setup' : 'Continue'}
        </Button>
      </div>
    </form>
  )
}
