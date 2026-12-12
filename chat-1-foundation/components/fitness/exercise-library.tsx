'use client'

import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { EQUIPMENT_OPTIONS, type Equipment } from '@/lib/onboarding/options'
import { filterExercises } from '@/lib/fitness/search'
import type { Exercise } from '@/lib/fitness/types'
import { MUSCLE_FILTERS, MUSCLE_LABELS } from '@/lib/fitness/vocab'
import { cx } from '@/lib/utils'

const EQUIPMENT_LABEL = Object.fromEntries(EQUIPMENT_OPTIONS.map((o) => [o.value, o.label])) as Record<
  Equipment,
  string
>

interface ExerciseLibraryProps {
  exercises: Exercise[]
  myEquipment: Equipment[]
}

export function ExerciseLibrary({ exercises, myEquipment }: ExerciseLibraryProps) {
  const [query, setQuery] = useState('')
  const [muscleFilter, setMuscleFilter] = useState<string | null>(null)
  const [onlyMine, setOnlyMine] = useState(myEquipment.length > 0)

  const results = useMemo(() => {
    const group = MUSCLE_FILTERS.find((f) => f.label === muscleFilter)
    return filterExercises(exercises, {
      query,
      muscles: group?.muscles,
      equipment: onlyMine ? myEquipment : undefined,
    })
  }, [exercises, query, muscleFilter, onlyMine, myEquipment])

  return (
    <div className="space-y-5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" aria-hidden />
        <input
          type="search"
          inputMode="search"
          placeholder="Search by name, like RDL or hip thrust"
          aria-label="Search exercises"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3.5 text-base text-slate-800 shadow-sm placeholder:text-stone-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
        />
      </div>

      <div className="-mx-1 flex flex-wrap gap-2" role="group" aria-label="Filter by muscle">
        {[null, ...MUSCLE_FILTERS.map((f) => f.label)].map((label) => {
          const selected = muscleFilter === label
          return (
            <button
              key={label ?? 'all'}
              type="button"
              aria-pressed={selected}
              onClick={() => setMuscleFilter(label)}
              className={cx(
                'rounded-full border px-3 py-1.5 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-300',
                selected
                  ? 'border-sage-500 bg-sage-50 font-medium text-sage-800'
                  : 'border-stone-200 bg-white text-slate-600 hover:border-stone-300'
              )}
            >
              {label ?? 'All'}
            </button>
          )
        })}
      </div>

      {myEquipment.length > 0 && (
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={onlyMine}
            onChange={(e) => setOnlyMine(e.target.checked)}
            className="h-4 w-4 accent-sage-600"
          />
          Only equipment I have
        </label>
      )}

      <p className="text-xs text-slate-500" aria-live="polite">
        {results.length} {results.length === 1 ? 'exercise' : 'exercises'}
      </p>

      {results.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-sm text-slate-600">
          Nothing matches yet. Try a shorter search, another muscle, or include all equipment.
        </div>
      ) : (
        <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
          {results.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800">{e.name}</p>
                <p className="truncate text-xs text-slate-500">
                  {MUSCLE_LABELS[e.primary_muscle_group]}
                  {e.secondary_muscle_groups.length > 0 &&
                    ` · ${e.secondary_muscle_groups.map((m) => MUSCLE_LABELS[m]).join(', ')}`}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-1 text-xs text-slate-600">
                {EQUIPMENT_LABEL[e.equipment_required]}
                {e.is_custom && ' · yours'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
