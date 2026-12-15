'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeftRight, Check, CloudOff, Plus, Trash2 } from 'lucide-react'
import {
  deleteSet,
  discardSession,
  finishSession,
  saveSet,
  updatePlan,
  type SwapOption,
} from '@/app/(app)/fitness/session/actions'
import { ExercisePicker } from '@/components/fitness/exercise-picker'
import { Button, Notice } from '@/components/ui/form'
import { APP_TIME_ZONE } from '@/lib/constants'
import { fromDisplay, unitLabel } from '@/lib/fitness/load'
import { DEFAULT_TARGET } from '@/lib/fitness/program'
import { REASON_TEXT } from '@/lib/fitness/progression'
import type { PlanEntry, SetType } from '@/lib/fitness/session'
import type { Exercise } from '@/lib/fitness/types'
import type { Equipment, UnitPreference } from '@/lib/onboarding/options'
import { cx } from '@/lib/utils'
import { dequeue, enqueue, readQueue, type QueuedSet } from './pending-queue'
import { RestTimer } from './rest-timer'
import { SwapSheet } from './swap-sheet'
import type { LoggerItem } from './types'

type Status = 'todo' | 'saving' | 'saved' | 'queued' | 'edited'

interface Row {
  id: string
  set_type: SetType
  load: string
  reps: string
  rir: string
  status: Status
}

const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n))

function rowsFor(item: LoggerItem): Row[] {
  const saved: Row[] = item.saved.map((s) => ({
    id: s.id,
    set_type: s.set_type,
    load: str(s.load),
    reps: String(s.reps),
    rir: str(s.rir),
    status: 'saved',
  }))
  const workingDone = item.saved.filter((s) => s.set_type === 'working').length
  const todo: Row[] = Array.from({ length: Math.max(0, item.entry.target_sets - workingDone) }, (_, i) => {
    const target = item.suggestion.sets[workingDone + i]
    return {
      id: crypto.randomUUID(),
      set_type: 'working',
      load: str(target?.load),
      reps: str(target?.reps),
      rir: str(item.entry.rir_target),
      status: 'todo',
    }
  })
  return [...saved, ...todo]
}

interface SessionLoggerProps {
  sessionId: string
  workoutName: string
  unit: UnitPreference
  items: LoggerItem[]
  exercises: Exercise[]
  myEquipment: Equipment[]
}

export function SessionLogger({
  sessionId,
  workoutName,
  unit,
  items,
  exercises,
  myEquipment,
}: SessionLoggerProps) {
  const router = useRouter()
  const [plan, setPlan] = useState<PlanEntry[]>(() => items.map((i) => i.entry))
  const [rows, setRows] = useState<Record<string, Row[]>>(() =>
    Object.fromEntries(items.map((i) => [i.entry.exercise_id, rowsFor(i)]))
  )
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [queued, setQueued] = useState(0)
  const [pending, startTransition] = useTransition()

  const [swapped, setSwapped] = useState<Record<string, LoggerItem>>({})
  const [swapping, setSwapping] = useState<PlanEntry | null>(null)
  const itemsById = useMemo(
    () => new Map([...Object.values(swapped), ...items].map((i) => [i.entry.exercise_id, i])),
    [items, swapped]
  )
  const exerciseById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises])

  // When the server sends new items (after adding an exercise), give them rows.
  useEffect(() => {
    setRows((current) => {
      const missing = items.filter((i) => !current[i.entry.exercise_id])
      if (missing.length === 0) return current
      return { ...current, ...Object.fromEntries(missing.map((i) => [i.entry.exercise_id, rowsFor(i)])) }
    })
  }, [items])

  /* ------------------------------------------------------- saving sets */

  const setStatus = useCallback((exerciseId: string, rowId: string, status: Status) => {
    setRows((r) => ({
      ...r,
      [exerciseId]: (r[exerciseId] ?? []).map((row) => (row.id === rowId ? { ...row, status } : row)),
    }))
  }, [])

  const send = useCallback(
    async (item: QueuedSet) => {
      const { payload } = item
      const result = await saveSet(payload).catch(() => ({ error: 'offline' }))
      if (result?.error) {
        enqueue(sessionId, item)
        setStatus(payload.exercise_id, payload.id, 'queued')
      } else {
        dequeue(sessionId, payload.id)
        setStatus(payload.exercise_id, payload.id, 'saved')
      }
      setQueued(readQueue(sessionId).length)
    },
    [sessionId, setStatus]
  )

  const flushing = useRef(false)
  const flush = useCallback(async () => {
    if (flushing.current) return
    flushing.current = true
    try {
      for (const item of readQueue(sessionId)) await send(item)
    } finally {
      flushing.current = false
    }
  }, [sessionId, send])

  // Restore anything left on this phone from a dropped connection, then retry.
  useEffect(() => {
    const leftovers = readQueue(sessionId)
    if (leftovers.length > 0) {
      setRows((current) => {
        const next = { ...current }
        for (const { payload: p, load } of leftovers) {
          const list = next[p.exercise_id] ?? []
          if (list.some((r) => r.id === p.id)) {
            next[p.exercise_id] = list.map((r) => (r.id === p.id ? { ...r, status: 'queued' } : r))
          } else {
            const row: Row = {
              id: p.id,
              set_type: p.set_type,
              load,
              reps: String(p.reps),
              rir: str(p.rir),
              status: 'queued',
            }
            // Drop one unlogged placeholder so the set count stays right.
            const todoIndex = list.findIndex((r) => r.status === 'todo' && r.set_type === p.set_type)
            next[p.exercise_id] =
              todoIndex >= 0 ? list.map((r, i) => (i === todoIndex ? row : r)) : [...list, row]
          }
        }
        return next
      })
    }
    setQueued(leftovers.length)
    void flush()

    const retry = () => void flush()
    window.addEventListener('online', retry)
    const t = setInterval(retry, 15000)
    return () => {
      window.removeEventListener('online', retry)
      clearInterval(t)
    }
  }, [sessionId, flush])

  function logRow(entry: PlanEntry, row: Row, index: number) {
    const reps = Number(row.reps)
    const load = row.load.trim() === '' ? null : Number(row.load)
    if (row.reps.trim() === '' || !Number.isInteger(reps) || reps < 0) {
      setNotice('Add the reps for that set first.')
      return
    }
    if (load !== null && (!Number.isFinite(load) || load < 0)) {
      setNotice('The weight needs to be a number.')
      return
    }
    setNotice(null)
    setStatus(entry.exercise_id, row.id, 'saving')

    void send({
      load: row.load,
      payload: {
        id: row.id,
        session_id: sessionId,
        exercise_id: entry.exercise_id,
        set_number: index + 1,
        set_type: row.set_type,
        weight_kg: load === null ? null : fromDisplay(load, unit),
        reps,
        rir: row.rir === '' ? null : Number(row.rir),
        original_exercise_id: entry.original_exercise_id,
      },
    })

    // A short "rest" is just the walk to the other half of a superset: no timer for that.
    if (row.set_type === 'working' && row.status === 'todo' && entry.rest_sec >= 30) {
      setRestEndsAt(Date.now() + entry.rest_sec * 1000)
    }
  }

  function editRow(exerciseId: string, rowId: string, change: Partial<Row>) {
    setRows((r) => ({
      ...r,
      [exerciseId]: r[exerciseId].map((row) =>
        row.id === rowId
          ? {
              ...row,
              ...change,
              status: row.status === 'saved' || row.status === 'queued' ? 'edited' : row.status,
            }
          : row
      ),
    }))
  }

  function removeRow(exerciseId: string, row: Row) {
    setRows((r) => ({ ...r, [exerciseId]: r[exerciseId].filter((x) => x.id !== row.id) }))
    dequeue(sessionId, row.id)
    setQueued(readQueue(sessionId).length)
    if (row.status !== 'todo') {
      void deleteSet(row.id).then((res) => res?.error && setNotice(res.error))
    }
  }

  function addRow(entry: PlanEntry, type: SetType) {
    setRows((r) => {
      const list = r[entry.exercise_id] ?? []
      const last = [...list].reverse().find((x) => x.set_type === 'working')
      const row: Row = {
        id: crypto.randomUUID(),
        set_type: type,
        load: type === 'warmup' ? '' : (last?.load ?? ''),
        reps: type === 'warmup' ? '' : (last?.reps ?? ''),
        rir: type === 'working' ? str(entry.rir_target) : '',
        status: 'todo',
      }
      return { ...r, [entry.exercise_id]: type === 'warmup' ? [row, ...list] : [...list, row] }
    })
  }

  /* ------------------------------------------------------- plan changes */

  function addExercise(exercise: Exercise) {
    const next: PlanEntry[] = [
      ...plan,
      { exercise_id: exercise.id, order: plan.length, ...DEFAULT_TARGET, original_exercise_id: null },
    ]
    setPlan(next)
    setRows((r) => ({
      ...r,
      [exercise.id]: Array.from({ length: DEFAULT_TARGET.target_sets }, () => ({
        id: crypto.randomUUID(),
        set_type: 'working' as const,
        load: '',
        reps: '',
        rir: str(DEFAULT_TARGET.rir_target),
        status: 'todo' as const,
      })),
    }))
    startTransition(async () => {
      const res = await updatePlan(sessionId, next)
      if (res?.error) setNotice(res.error)
      else router.refresh()
    })
  }

  function removeExercise(entry: PlanEntry) {
    const next = plan.filter((p) => p.exercise_id !== entry.exercise_id).map((p, order) => ({ ...p, order }))
    setPlan(next)
    startTransition(async () => {
      const res = await updatePlan(sessionId, next)
      if (res?.error) setNotice(res.error)
    })
  }

  function swap(entry: PlanEntry, option: SwapOption) {
    const replacement = option.item
    const next = plan.map((p) =>
      p.exercise_id === entry.exercise_id
        ? {
            ...replacement.entry,
            order: p.order,
            // A swapped exercise keeps its place in a superset, and the pair's rest.
            ...(p.superset ? { superset: p.superset, rest_sec: p.rest_sec } : {}),
          }
        : p
    )
    setSwapping(null)
    setPlan(next)
    setSwapped((s) => ({ ...s, [replacement.entry.exercise_id]: replacement }))
    setRows((r) => {
      const rest = { ...r }
      delete rest[entry.exercise_id]
      return { ...rest, [replacement.entry.exercise_id]: rowsFor(replacement) }
    })
    startTransition(async () => {
      const res = await updatePlan(sessionId, next)
      if (res?.error) setNotice(res.error)
      else router.refresh()
    })
  }

  /* -------------------------------------------------------- finishing */

  const [finishing, setFinishing] = useState(false)
  const [rpe, setRpe] = useState('')
  const [notes, setNotes] = useState('')
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const planIds = useMemo(() => plan.map((p) => p.exercise_id), [plan])
  const anyLogged = Object.values(rows).some((list) => list.some((r) => r.status !== 'todo'))

  function finish() {
    if (queued > 0) {
      setNotice('A few sets are still waiting to save. Give it a moment with signal, then finish.')
      void flush()
      return
    }
    startTransition(async () => {
      const res = await finishSession(sessionId, { session_rpe: rpe === '' ? null : Number(rpe), notes })
      if (res?.error) setNotice(res.error)
    })
  }

  /* ------------------------------------------------------------ render */

  const unitText = unitLabel(unit)
  const cell =
    'w-full rounded-lg border border-stone-300 bg-white px-1.5 py-2 text-center text-base tabular-nums text-slate-800 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200'

  return (
    <div className="space-y-5 pb-28">
      {queued > 0 && (
        <Notice>
          <span className="inline-flex items-center gap-2">
            <CloudOff className="h-4 w-4" aria-hidden />
            {queued} {queued === 1 ? 'set is' : 'sets are'} saved on this phone and will sync when you have
            signal.
          </span>
        </Notice>
      )}
      {notice && <Notice>{notice}</Notice>}

      {plan.length === 0 && (
        <p className="rounded-2xl border border-stone-200 bg-white px-4 py-5 text-sm text-slate-600">
          No exercises yet. Add the first one to start logging.
        </p>
      )}

      {plan.map((entry, index) => {
        const partner = entry.superset
          ? plan.find((p, i) => i !== index && p.superset === entry.superset)
          : undefined
        const isFirst = partner ? plan.indexOf(partner) > index : false
        const partnerName = partner ? (exerciseById.get(partner.exercise_id)?.name ?? 'the next exercise') : ''
        const item = itemsById.get(entry.exercise_id)
        const exercise = item?.exercise ?? exerciseById.get(entry.exercise_id) ?? null
        const list = rows[entry.exercise_id] ?? []
        const step = item?.step ?? 5
        const hasLogged = list.some((r) => r.status !== 'todo')
        let workingNo = 0

        return (
          <section
            key={entry.exercise_id}
            className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                {partner && (
                  <p className="text-xs font-medium text-sage-700">
                    Superset {entry.superset}
                    {isFirst ? 1 : 2} · {isFirst ? `then straight to ${partnerName}` : `after ${partnerName}, then rest`}
                  </p>
                )}
                <h2 className="text-base font-semibold text-slate-800">{exercise?.name ?? 'Exercise'}</h2>
                <p className="text-xs text-slate-500">
                  {entry.target_sets} × {entry.rep_min}
                  {entry.rep_max !== entry.rep_min && `–${entry.rep_max}`}
                  {entry.rir_target !== null && ` · RIR ${entry.rir_target}`}
                  {entry.rest_sec >= 30 && ` · rest ${Math.round(entry.rest_sec / 15) / 4} min`}
                </p>
              </div>
              {!hasLogged && (
                <span className="flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => setSwapping(entry)}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm text-sage-700 hover:bg-sage-50"
                  >
                    <ArrowLeftRight className="h-4 w-4" aria-hidden />
                    Swap
                  </button>
                  <button
                    type="button"
                    onClick={() => removeExercise(entry)}
                    aria-label={`Remove ${exercise?.name ?? 'exercise'} from today`}
                    className="rounded-full p-2 text-slate-400 hover:bg-stone-100 hover:text-slate-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </span>
              )}
            </div>

            <div className="mt-2 space-y-0.5 text-xs text-slate-500">
              {entry.original_exercise_id && (
                <p>
                  Swapped in for{' '}
                  {exerciseById.get(entry.original_exercise_id)?.name ?? 'the planned exercise'}.
                </p>
              )}
              {item?.lastTime ? (
                <p>
                  Last time (
                  {new Date(item.lastTime.date).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    timeZone: APP_TIME_ZONE,
                  })}
                  ):{' '}
                  {item.lastTime.sets.map((s) => `${s.load === null ? 'BW' : s.load} × ${s.reps}`).join(', ')}
                  {item.lastTime.sets.some((s) => s.load !== null) && ` ${unitText}`}
                </p>
              ) : (
                <p>
                  First time logging this one. Aim for {entry.rep_min}–{entry.rep_max} reps.
                </p>
              )}
              {item && item.suggestion.reason !== 'none' && <p>{REASON_TEXT[item.suggestion.reason]}</p>}
            </div>

            <div className="mt-3 grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)_3.5rem_2.5rem] items-end gap-1.5 sm:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_4rem_2.75rem] sm:gap-2 text-xs text-slate-500">
              <span>Set</span>
              <span>{unitText}</span>
              <span>Reps</span>
              <span>RIR</span>
              <span className="sr-only">Log</span>
            </div>

            <ol className="mt-1 space-y-2">
              {list.map((row, index) => {
                const label =
                  row.set_type === 'working' ? String(++workingNo) : row.set_type === 'warmup' ? 'W' : 'D'
                const done = row.status === 'saved' || row.status === 'queued' || row.status === 'saving'
                return (
                  <li
                    key={row.id}
                    className={cx(
                      'grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)_3.5rem_2.5rem] items-center gap-1.5 rounded-xl sm:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_4rem_2.75rem] sm:gap-2',
                      done && 'bg-sage-50/60'
                    )}
                  >
                    <button
                      type="button"
                      title="Remove this set"
                      onClick={() => removeRow(entry.exercise_id, row)}
                      className="h-9 rounded-lg text-sm font-medium text-slate-500 hover:bg-stone-100"
                      aria-label={`Remove set ${label}`}
                    >
                      {label}
                    </button>
                    <input
                      type="number"
                      inputMode="decimal"
                      step={step}
                      min={0}
                      placeholder={exercise?.equipment_required === 'bodyweight' ? 'BW' : '–'}
                      aria-label={`Set ${label} weight in ${unitText}`}
                      value={row.load}
                      onChange={(e) => editRow(entry.exercise_id, row.id, { load: e.target.value })}
                      className={cell}
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder={`${entry.rep_min}–${entry.rep_max}`}
                      aria-label={`Set ${label} reps`}
                      value={row.reps}
                      onChange={(e) => editRow(entry.exercise_id, row.id, { reps: e.target.value })}
                      className={cell}
                    />
                    <select
                      aria-label={`Set ${label} reps in reserve`}
                      value={row.rir}
                      onChange={(e) => editRow(entry.exercise_id, row.id, { rir: e.target.value })}
                      className={cell}
                    >
                      <option value="">–</option>
                      {[0, 1, 2, 3, 4, 5].map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => logRow(entry, row, index)}
                      disabled={row.status === 'saving' || row.status === 'saved'}
                      aria-label={done ? `Set ${label} logged` : `Log set ${label}`}
                      className={cx(
                        'grid h-10 w-10 place-items-center rounded-full transition',
                        done
                          ? 'bg-sage-600 text-white'
                          : 'border border-stone-300 bg-white text-slate-500 hover:border-sage-500'
                      )}
                    >
                      {row.status === 'queued' ? (
                        <CloudOff className="h-4 w-4" aria-hidden />
                      ) : (
                        <Check className="h-4 w-4" aria-hidden />
                      )}
                    </button>
                  </li>
                )
              })}
            </ol>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="ghost" className="px-3 py-2" onClick={() => addRow(entry, 'working')}>
                <Plus className="mr-1 h-4 w-4" aria-hidden /> Add set
              </Button>
              <Button variant="ghost" className="px-3 py-2" onClick={() => addRow(entry, 'warmup')}>
                <Plus className="mr-1 h-4 w-4" aria-hidden /> Warm-up
              </Button>
            </div>
          </section>
        )
      })}

      <Button variant="secondary" className="w-full" onClick={() => setPickerOpen(true)}>
        <Plus className="mr-1.5 h-4 w-4" aria-hidden /> Add exercise
      </Button>

      <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
        {finishing ? (
          <>
            <h2 className="text-base font-semibold text-slate-800">How did {workoutName} feel?</h2>
            <label className="block space-y-1.5">
              <span className="text-sm text-slate-700">Session effort (RPE)</span>
              <select value={rpe} onChange={(e) => setRpe(e.target.value)} className={cx(cell, 'text-left')}>
                <option value="">Skip</option>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
                  <option key={v} value={v}>
                    {v}
                    {v === 1 ? ' (very easy)' : v === 10 ? ' (max effort)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm text-slate-700">Notes</span>
              <textarea
                rows={3}
                maxLength={2000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything worth remembering next time"
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
            </label>
            <div className="flex gap-2">
              <Button onClick={finish} disabled={pending}>
                {pending ? 'Saving…' : 'Finish workout'}
              </Button>
              <Button variant="ghost" onClick={() => setFinishing(false)}>
                Back
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => setFinishing(true)} disabled={!anyLogged}>
              Finish workout
            </Button>
            <span className="flex-1" />
            {confirmDiscard ? (
              <span className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                {anyLogged ? 'Discard this workout and its logged sets?' : 'Discard this workout?'}
                <Button
                  variant="secondary"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await discardSession(sessionId)
                      if (res?.error) setNotice(res.error)
                    })
                  }
                >
                  Discard
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDiscard(false)}>
                  Keep
                </Button>
              </span>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmDiscard(true)}>
                Discard
              </Button>
            )}
          </div>
        )}
      </section>

      <RestTimer
        endsAt={restEndsAt}
        onExtend={(sec) => setRestEndsAt((t) => (t === null ? null : t + sec * 1000))}
        onDismiss={() => setRestEndsAt(null)}
      />

      <SwapSheet
        entry={swapping}
        exerciseName={swapping ? (exerciseById.get(swapping.exercise_id)?.name ?? 'exercise') : ''}
        planIds={planIds}
        unit={unit}
        onClose={() => setSwapping(null)}
        onChoose={(option) => swapping && swap(swapping, option)}
      />

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        exercises={exercises}
        myEquipment={myEquipment}
        chosenIds={new Set(planIds)}
        onPick={(e) => {
          addExercise(e)
          setPickerOpen(false)
        }}
        title="Add to today"
      />
    </div>
  )
}
