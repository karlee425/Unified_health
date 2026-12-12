'use client'

import { useEffect, useRef } from 'react'
import { Check, Plus, X } from 'lucide-react'
import type { Equipment } from '@/lib/onboarding/options'
import type { Exercise } from '@/lib/fitness/types'
import { Button } from '@/components/ui/form'
import { cx } from '@/lib/utils'
import {
  EquipmentTag,
  ExerciseFilterControls,
  ExerciseMeta,
  NoExerciseMatches,
  useExerciseFilters,
} from './exercise-filters'

interface ExercisePickerProps {
  open: boolean
  onClose: () => void
  exercises: Exercise[]
  myEquipment: Equipment[]
  /** Exercises already chosen, shown with a tick and not added twice. */
  chosenIds: ReadonlySet<string>
  onPick: (exercise: Exercise) => void
  title?: string
}

/** Full-screen on phones, centred panel on larger screens. Picks stay open so several can be added. */
export function ExercisePicker({
  open,
  onClose,
  exercises,
  myEquipment,
  chosenIds,
  onPick,
  title = 'Add exercises',
}: ExercisePickerProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const filters = useExerciseFilters(exercises, myEquipment)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-stone-50 p-0 backdrop:bg-slate-900/30 sm:m-auto sm:h-[85vh] sm:max-w-xl sm:rounded-3xl sm:shadow-xl"
    >
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-5 py-4">
            <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-full p-2 text-slate-500 hover:bg-stone-100"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <ExerciseFilterControls filters={filters} autoFocus />
            {filters.results.length === 0 ? (
              <NoExerciseMatches />
            ) : (
              <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
                {filters.results.map((e) => {
                  const chosen = chosenIds.has(e.id)
                  return (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => !chosen && onPick(e)}
                        aria-disabled={chosen}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-stone-50 focus:outline-none focus-visible:bg-sage-50"
                      >
                        <span
                          className={cx(
                            'grid h-7 w-7 shrink-0 place-items-center rounded-full',
                            chosen ? 'bg-sage-600 text-white' : 'bg-stone-100 text-slate-500',
                          )}
                          aria-hidden
                        >
                          {chosen ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-800">{e.name}</span>
                          <ExerciseMeta exercise={e} />
                        </span>
                        <EquipmentTag exercise={e} />
                        <span className="sr-only">{chosen ? 'Already added' : 'Add'}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-stone-200 px-5 py-4">
            <Button className="w-full" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      )}
    </dialog>
  )
}
