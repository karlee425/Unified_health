'use client'

import { useState, useSyncExternalStore, useTransition, type FormEvent } from 'react'
import { addRun } from '@/app/(app)/fitness/runs/actions'
import { Button, Notice, SegmentedControl } from '@/components/ui/form'
import {
  distanceUnit,
  parseDuration,
  RUN_KIND_LABELS,
  RUN_KINDS,
  toKm,
  type RunKind,
} from '@/lib/fitness/runs'
import type { UnitPreference } from '@/lib/onboarding/options'

/** Today's date on the phone, as YYYY-MM-DD. */
function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const subscribe = () => () => {}
const field =
  'w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 shadow-sm focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200'

export function RunForm({ unit, initialKind = 'easy' }: { unit: UnitPreference; initialKind?: RunKind }) {
  const today = useSyncExternalStore(subscribe, localToday, () => '')
  const [date, setDate] = useState<string | null>(null)
  const [kind, setKind] = useState<RunKind>(initialKind)
  const [distance, setDistance] = useState('')
  const [time, setTime] = useState('')
  const [rpe, setRpe] = useState('')
  const [hr, setHr] = useState('')
  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState<{ tone: 'gentle' | 'info'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  function submit(e: FormEvent) {
    e.preventDefault()
    const dist = Number(distance)
    const duration = parseDuration(time)
    if (!distance || !Number.isFinite(dist) || dist <= 0)
      return setMessage({ tone: 'gentle', text: 'Add the distance.' })
    if (duration === null)
      return setMessage({ tone: 'gentle', text: 'Add the time as minutes, m:ss or h:mm:ss.' })

    startTransition(async () => {
      const res = await addRun({
        performed_on: date ?? today,
        kind,
        distance_km: toKm(dist, unit),
        duration_sec: duration,
        avg_hr: hr === '' ? null : Math.round(Number(hr)),
        rpe: rpe === '' ? null : Number(rpe),
        notes,
      })
      if (res?.error) setMessage({ tone: 'gentle', text: res.error })
      else {
        setDistance('')
        setTime('')
        setRpe('')
        setHr('')
        setNotes('')
        setMessage({ tone: 'info', text: 'Run saved.' })
      }
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
      <SegmentedControl
        label="Kind of run"
        options={RUN_KINDS.map((k) => ({ value: k, label: RUN_KIND_LABELS[k] }))}
        value={kind}
        onChange={setKind}
      />
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Distance ({distanceUnit(unit)})</span>
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={distance}
            onChange={(e) => setDistance(e.target.value)}
            className={field}
          />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Time</span>
          <input
            inputMode="numeric"
            placeholder="45:30"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={field}
          />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Date</span>
          <input
            type="date"
            value={date ?? today}
            max={today || undefined}
            onChange={(e) => setDate(e.target.value)}
            className={field}
          />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Effort (1 to 10)</span>
          <select value={rpe} onChange={(e) => setRpe(e.target.value)} className={field}>
            <option value="">Skip</option>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Average heart rate</span>
          <input
            type="number"
            inputMode="numeric"
            min="30"
            max="250"
            placeholder="Optional"
            value={hr}
            onChange={(e) => setHr(e.target.value)}
            className={field}
          />
        </label>
      </div>
      <label className="block space-y-1.5">
        <span className="block text-sm font-medium text-slate-700">Notes</span>
        <textarea
          rows={2}
          maxLength={2000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={field}
        />
      </label>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save run'}
      </Button>
    </form>
  )
}
