'use client'

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { getSwapOptions, type SwapOption } from '@/app/(app)/fitness/session/actions'
import { EquipmentTag, ExerciseMeta } from '@/components/fitness/exercise-filters'
import { Notice } from '@/components/ui/form'
import { unitLabel } from '@/lib/fitness/load'
import type { PlanEntry } from '@/lib/fitness/session'
import type { UnitPreference } from '@/lib/onboarding/options'

interface SwapSheetProps {
  entry: PlanEntry | null
  exerciseName: string
  planIds: string[]
  unit: UnitPreference
  onClose: () => void
  onChoose: (option: SwapOption) => void
}

export function SwapSheet({ entry, exerciseName, planIds, unit, onClose, onChoose }: SwapSheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [state, setState] = useState<{ key: string; options?: SwapOption[]; error?: string } | null>(null)
  const key = entry ? `${entry.exercise_id}:${planIds.join(',')}` : ''

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (entry && !dialog.open) dialog.showModal()
    if (!entry && dialog.open) dialog.close()
  }, [entry])

  useEffect(() => {
    if (!entry) return
    let cancelled = false
    getSwapOptions(entry, planIds)
      .then((res) => {
        if (!cancelled) setState('error' in res ? { key, error: res.error } : { key, options: res.options })
      })
      .catch(
        () => !cancelled && setState({ key, error: "Swaps couldn't load. Check your signal and try again." })
      )
    return () => {
      cancelled = true
    }
  }, [entry, planIds, key])

  const current = state?.key === key ? state : null
  const fallback = current?.options?.length ? !current.options[0].samePattern : false

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={`Swap ${exerciseName}`}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-stone-50 p-0 backdrop:bg-slate-900/30 sm:m-auto sm:h-auto sm:max-h-[85vh] sm:max-w-xl sm:rounded-3xl sm:shadow-xl"
    >
      {entry && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-5 py-4">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-slate-800">Swap {exerciseName}</h2>
              <p className="text-xs text-slate-500">Same muscle and movement, with equipment you have.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-full p-2 text-slate-500 hover:bg-stone-100"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {!current && <p className="text-sm text-slate-500">Finding swaps…</p>}
            {current?.error && <Notice>{current.error}</Notice>}
            {current?.options?.length === 0 && (
              <p className="rounded-2xl border border-stone-200 bg-white p-5 text-sm text-slate-600">
                Nothing else in your library trains this muscle with your equipment. Add a custom exercise or
                include more equipment in your profile.
              </p>
            )}
            {fallback && (
              <p className="text-sm text-slate-600">
                No close match for this movement, so these train the same muscle a different way.
              </p>
            )}
            {current?.options && current.options.length > 0 && (
              <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
                {current.options.map((option) => {
                  const ex = option.item.exercise!
                  const last = option.item.lastTime
                  return (
                    <li key={ex.id}>
                      <button
                        type="button"
                        onClick={() => onChoose(option)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-stone-50 focus:outline-none focus-visible:bg-sage-50"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-800">{ex.name}</span>
                          <ExerciseMeta exercise={ex} />
                          <span className="block text-xs text-slate-500">
                            {last
                              ? `Your last: ${last.sets
                                  .map((s) => `${s.load === null ? 'BW' : s.load} × ${s.reps}`)
                                  .join(
                                    ', '
                                  )}${last.sets.some((s) => s.load !== null) ? ` ${unitLabel(unit)}` : ''}`
                              : 'New to you'}
                          </span>
                        </span>
                        <EquipmentTag exercise={ex} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}
