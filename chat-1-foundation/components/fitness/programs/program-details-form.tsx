'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { createProgram, updateProgram } from '@/app/(app)/fitness/programs/actions'
import { Button, Notice, TextField } from '@/components/ui/form'
import { SPLIT_LABELS, SPLIT_TYPES, type SplitType } from '@/lib/fitness/program'
import { GOAL_OPTIONS, type PrimaryGoal } from '@/lib/onboarding/options'

interface ProgramDetailsFormProps {
  /** Omit to create a new program. */
  programId?: string
  initial?: { name: string; goal: PrimaryGoal | null; split_type: SplitType | null }
  defaultGoal?: PrimaryGoal | null
}

const selectClass =
  'w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 shadow-sm focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200'

export function ProgramDetailsForm({ programId, initial, defaultGoal = null }: ProgramDetailsFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [goal, setGoal] = useState<PrimaryGoal | ''>(initial?.goal ?? defaultGoal ?? '')
  const [split, setSplit] = useState<SplitType | ''>(initial?.split_type ?? '')
  const [message, setMessage] = useState<{ tone: 'gentle' | 'info'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  function submit(e: FormEvent) {
    e.preventDefault()
    const input = { name, goal: goal || null, split_type: split || null }
    startTransition(async () => {
      const result = programId ? await updateProgram(programId, input) : await createProgram(input)
      if (result?.error) setMessage({ tone: 'gentle', text: result.error })
      else if (programId) setMessage({ tone: 'info', text: 'Saved.' })
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField
        label="Program name"
        placeholder="Glute focus, 5 days"
        value={name}
        maxLength={80}
        required
        onChange={(e) => {
          setName(e.target.value)
          setMessage(null)
        }}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Goal</span>
          <select
            value={goal}
            onChange={(e) => setGoal(e.target.value as PrimaryGoal | '')}
            className={selectClass}
          >
            <option value="">Not set</option>
            {GOAL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Split</span>
          <select
            value={split}
            onChange={(e) => setSplit(e.target.value as SplitType | '')}
            className={selectClass}
          >
            <option value="">Not set</option>
            {SPLIT_TYPES.map((s) => (
              <option key={s} value={s}>
                {SPLIT_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Button type="submit" disabled={pending || name.trim() === ''}>
        {pending ? 'Saving…' : programId ? 'Save details' : 'Create program'}
      </Button>
    </form>
  )
}
