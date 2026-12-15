'use client'

import { useMemo, useState, useTransition, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { deleteDay, updateDay } from '@/app/(app)/fitness/programs/actions'
import { ExercisePicker } from '@/components/fitness/exercise-picker'
import { Button, Notice } from '@/components/ui/form'
import type { ProgramDay } from '@/lib/data/programs'
import {
  DEFAULT_TARGET,
  LIMITS,
  WEEKDAYS,
  targetExercisesSchema,
  type TargetExercise,
} from '@/lib/fitness/program'
import type { Exercise } from '@/lib/fitness/types'
import { MUSCLE_LABELS } from '@/lib/fitness/vocab'
import type { Equipment } from '@/lib/onboarding/options'
import { cx } from '@/lib/utils'

interface Row {
  key: string
  exercise_id: string
  sets: string
  repMin: string
  repMax: string
  rir: string
  rest: string
  superset: TargetExercise['superset']
}

const RIR_CHOICES = Array.from({ length: LIMITS.rir.max * 2 + 1 }, (_, i) => String(i / 2))
const REST_CHOICES = [0, 15, 30, 45, 60, 90, 120, 150, 180, 240, 300]

function toRow(t: TargetExercise): Row {
  return {
    key: crypto.randomUUID(),
    exercise_id: t.exercise_id,
    sets: String(t.target_sets),
    repMin: String(t.rep_min),
    repMax: String(t.rep_max),
    rir: t.rir_target === null ? '' : String(t.rir_target),
    rest: String(t.rest_sec),
    superset: t.superset ?? null,
  }
}

function toTargets(rows: Row[]) {
  return rows.map((r, order) => ({
    exercise_id: r.exercise_id,
    order,
    target_sets: Number(r.sets),
    rep_min: Number(r.repMin),
    rep_max: Number(r.repMax),
    rir_target: r.rir === '' ? null : Number(r.rir),
    rest_sec: Number(r.rest),
    superset: r.superset,
  }))
}

function formatRest(sec: number) {
  if (sec < 60) return `${sec} s`
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return s ? `${m}:${String(s).padStart(2, '0')}` : `${m} min`
}

interface DayEditorProps {
  programId: string
  day: ProgramDay
  /** Weekdays used by the program's other days. */
  takenDays: number[]
  exercises: Exercise[]
  myEquipment: Equipment[]
}

export function DayEditor({ programId, day, takenDays, exercises, myEquipment }: DayEditorProps) {
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises])

  const initial = useMemo(
    () => ({ name: day.name, dayIndex: day.day_index, rows: day.targets.map(toRow) }),
    [day]
  )
  const [name, setName] = useState(initial.name)
  const [dayIndex, setDayIndex] = useState(initial.dayIndex)
  const [rows, setRows] = useState<Row[]>(initial.rows)
  const [saved, setSaved] = useState(
    JSON.stringify([initial.name, initial.dayIndex, toTargets(initial.rows)])
  )
  const [message, setMessage] = useState<{ tone: 'gentle' | 'info'; text: string } | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pending, startTransition] = useTransition()

  const current = JSON.stringify([name.trim(), dayIndex, toTargets(rows)])
  const dirty = current !== saved
  const chosenIds = useMemo(() => new Set(rows.map((r) => r.exercise_id)), [rows])

  function patch(key: string, change: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...change } : r)))
    setMessage(null)
  }

  function move(index: number, delta: -1 | 1) {
    setRows((rs) => {
      const next = [...rs]
      const [row] = next.splice(index, 1)
      next.splice(index + delta, 0, row)
      return next
    })
  }

  function add(exercise: Exercise) {
    if (rows.length >= LIMITS.exercisesPerDay) {
      setMessage({ tone: 'gentle', text: `A day can hold up to ${LIMITS.exercisesPerDay} exercises.` })
      return
    }
    setRows((rs) => [...rs, toRow({ exercise_id: exercise.id, order: rs.length, ...DEFAULT_TARGET })])
    setMessage(null)
  }

  function save() {
    const targets = toTargets(rows)
    const check = targetExercisesSchema.safeParse(targets)
    if (!check.success) {
      setMessage({
        tone: 'gentle',
        text: check.error.issues[0]?.message ?? 'A few numbers need another look.',
      })
      return
    }
    startTransition(async () => {
      const result = await updateDay(programId, day.id, {
        details: { name, day_index: dayIndex },
        targets: check.data,
      })
      if (result?.error) {
        setMessage({ tone: 'gentle', text: result.error })
      } else {
        setSaved(current)
        setMessage({ tone: 'info', text: 'Saved.' })
      }
    })
  }

  function remove() {
    startTransition(async () => {
      const result = await deleteDay(programId, day.id)
      if (result?.error) setMessage({ tone: 'gentle', text: result.error })
    })
  }

  const numberInput =
    'w-full rounded-lg border border-stone-300 bg-white px-2 py-2 text-center text-base text-slate-800 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200'

  return (
    <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <label className="space-y-1">
          <span className="block text-xs font-medium text-slate-500">Day</span>
          <select
            value={dayIndex}
            onChange={(e) => setDayIndex(Number(e.target.value))}
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base text-slate-800 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
          >
            {WEEKDAYS.map((w, i) => (
              <option key={w} value={i} disabled={takenDays.includes(i)}>
                {w}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="block text-xs font-medium text-slate-500">Workout name</span>
          <input
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
          />
        </label>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl bg-stone-50 px-4 py-5 text-sm text-slate-600">
          No exercises yet. Add a few from your library.
        </p>
      ) : (
        <ol className="space-y-3">
          {rows.map((row, i) => {
            const ex = byId.get(row.exercise_id)
            return (
              <li key={row.key} className="rounded-2xl border border-stone-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {i + 1}. {ex?.name ?? 'Exercise no longer in your library'}
                    </p>
                    {ex && <p className="text-xs text-slate-500">{MUSCLE_LABELS[ex.primary_muscle_group]}</p>}
                  </div>
                  <div className="flex shrink-0 items-center">
                    <IconButton label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp className="h-4 w-4" />
                    </IconButton>
                    <IconButton label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                      <ArrowDown className="h-4 w-4" />
                    </IconButton>
                    <IconButton
                      label={`Remove ${ex?.name ?? 'exercise'}`}
                      onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </IconButton>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-[repeat(3,4.5rem)_1fr_1fr]">
                  <Field label="Sets">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={LIMITS.sets.min}
                      max={LIMITS.sets.max}
                      value={row.sets}
                      onChange={(e) => patch(row.key, { sets: e.target.value })}
                      className={numberInput}
                    />
                  </Field>
                  <Field label="Reps from">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={LIMITS.reps.min}
                      max={LIMITS.reps.max}
                      value={row.repMin}
                      onChange={(e) => patch(row.key, { repMin: e.target.value })}
                      className={numberInput}
                    />
                  </Field>
                  <Field label="to">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={LIMITS.reps.min}
                      max={LIMITS.reps.max}
                      value={row.repMax}
                      onChange={(e) => patch(row.key, { repMax: e.target.value })}
                      className={numberInput}
                    />
                  </Field>
                  <Field label="RIR">
                    <select
                      value={row.rir}
                      onChange={(e) => patch(row.key, { rir: e.target.value })}
                      className={numberInput}
                    >
                      <option value="">None</option>
                      {RIR_CHOICES.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Rest" className="col-span-4 sm:col-span-1">
                    <select
                      value={row.rest}
                      onChange={(e) => patch(row.key, { rest: e.target.value })}
                      className={numberInput}
                    >
                      {[...new Set([...REST_CHOICES, Number(row.rest)])]
                        .sort((a, b) => a - b)
                        .map((s) => (
                          <option key={s} value={s}>
                            {formatRest(s)}
                          </option>
                        ))}
                    </select>
                  </Field>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setPickerOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" aria-hidden />
          Add exercise
        </Button>
        <Button onClick={save} disabled={!dirty || pending}>
          {pending ? 'Saving…' : 'Save day'}
        </Button>
        <span className="flex-1" />
        {confirmDelete ? (
          <span className="flex items-center gap-2 text-sm text-slate-600">
            Remove this day?
            <Button variant="secondary" onClick={remove} disabled={pending}>
              Remove
            </Button>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Keep
            </Button>
          </span>
        ) : (
          <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
            Remove day
          </Button>
        )}
      </div>

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        exercises={exercises}
        myEquipment={myEquipment}
        chosenIds={chosenIds}
        onPick={add}
        title={`Add to ${name.trim() || WEEKDAYS[dayIndex]}`}
      />
    </section>
  )
}

function Field({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={cx('space-y-1', className)}>
      <span className="block text-xs text-slate-500">{label}</span>
      {children}
    </label>
  )
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="rounded-full p-2 text-slate-500 transition hover:bg-stone-100 disabled:opacity-30"
    >
      {children}
    </button>
  )
}
