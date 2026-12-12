'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { addDay } from '@/app/(app)/fitness/programs/actions'
import { Button, Notice } from '@/components/ui/form'
import { WEEKDAYS } from '@/lib/fitness/program'

export function AddDayForm({ programId, takenDays }: { programId: string; takenDays: number[] }) {
  const free = WEEKDAYS.map((_, i) => i).filter((i) => !takenDays.includes(i))
  const [dayIndex, setDayIndex] = useState<number>(free[0] ?? 0)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (free.length === 0) {
    return <p className="text-sm text-slate-500">Every weekday has a workout in this program.</p>
  }

  const selected = free.includes(dayIndex) ? dayIndex : free[0]

  function submit(e: FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const result = await addDay(programId, { day_index: selected, name })
      if (result?.error) setError(result.error)
      else {
        setName('')
        setError(null)
      }
    })
  }

  const field =
    'rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200'

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-3xl border border-dashed border-stone-300 p-4 sm:p-5"
    >
      <p className="text-sm font-medium text-slate-700">Add a training day</p>
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr_auto]">
        <select
          aria-label="Weekday"
          value={selected}
          onChange={(e) => setDayIndex(Number(e.target.value))}
          className={field}
        >
          {free.map((i) => (
            <option key={i} value={i}>
              {WEEKDAYS[i]}
            </option>
          ))}
        </select>
        <input
          aria-label="Workout name"
          placeholder="Lower A, glutes and hamstrings"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          className={field}
        />
        <Button type="submit" disabled={pending || name.trim() === ''}>
          {pending ? 'Adding…' : 'Add day'}
        </Button>
      </div>
      {error && <Notice>{error}</Notice>}
    </form>
  )
}
