'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { createCustomExercise } from '@/app/(app)/fitness/exercises/actions'
import { Button, Notice, TextField } from '@/components/ui/form'
import { MOVEMENT_LABELS } from '@/lib/fitness/custom-exercise'
import {
  MOVEMENT_PATTERNS,
  MUSCLE_GROUPS,
  MUSCLE_LABELS,
  type MovementPattern,
  type MuscleGroup,
} from '@/lib/fitness/vocab'
import { EQUIPMENT_OPTIONS, type Equipment } from '@/lib/onboarding/options'
import { cx } from '@/lib/utils'

const select =
  'w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 shadow-sm focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200'

export function CustomExerciseForm() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [primary, setPrimary] = useState<MuscleGroup>('glutes')
  const [secondary, setSecondary] = useState<MuscleGroup[]>([])
  const [pattern, setPattern] = useState<MovementPattern>('hip_thrust')
  const [equipment, setEquipment] = useState<Equipment>('dumbbell')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Plus className="mr-1.5 h-4 w-4" aria-hidden /> Add your own exercise
      </Button>
    )
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const res = await createCustomExercise({
        name,
        primary_muscle_group: primary,
        secondary_muscle_groups: secondary,
        movement_pattern: pattern,
        equipment_required: equipment,
        biomechanical_notes: notes,
      })
      if ('error' in res) setError(res.error)
      else router.push(`/fitness/exercises/${res.slug}`)
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-800">Add your own exercise</h2>
      <TextField
        label="Name"
        value={name}
        maxLength={80}
        required
        onChange={(e) => setName(e.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Main muscle</span>
          <select
            value={primary}
            onChange={(e) => setPrimary(e.target.value as MuscleGroup)}
            className={select}
          >
            {MUSCLE_GROUPS.map((m) => (
              <option key={m} value={m}>
                {MUSCLE_LABELS[m]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Movement</span>
          <select
            value={pattern}
            onChange={(e) => setPattern(e.target.value as MovementPattern)}
            className={select}
          >
            {MOVEMENT_PATTERNS.map((p) => (
              <option key={p} value={p}>
                {MOVEMENT_LABELS[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Equipment</span>
          <select
            value={equipment}
            onChange={(e) => setEquipment(e.target.value as Equipment)}
            className={select}
          >
            {EQUIPMENT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium text-slate-700">Also works (optional)</legend>
        <div className="flex flex-wrap gap-2">
          {MUSCLE_GROUPS.filter((m) => m !== primary).map((m) => {
            const on = secondary.includes(m)
            return (
              <button
                key={m}
                type="button"
                aria-pressed={on}
                onClick={() => setSecondary((s) => (on ? s.filter((x) => x !== m) : [...s, m].slice(0, 6)))}
                className={cx(
                  'rounded-full border px-3 py-1.5 text-sm transition',
                  on ? 'border-sage-500 bg-sage-50 text-sage-800' : 'border-stone-200 bg-white text-slate-600'
                )}
              >
                {MUSCLE_LABELS[m]}
              </button>
            )
          })}
        </div>
      </fieldset>
      <label className="block space-y-1.5">
        <span className="block text-sm font-medium text-slate-700">Notes (optional)</span>
        <textarea
          rows={2}
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={select}
        />
      </label>
      {error && <Notice>{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending || name.trim() === ''}>
          {pending ? 'Saving…' : 'Save exercise'}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
