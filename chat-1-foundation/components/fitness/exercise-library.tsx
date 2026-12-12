'use client'

import Link from 'next/link'
import type { Equipment } from '@/lib/onboarding/options'
import type { Exercise } from '@/lib/fitness/types'
import {
  EquipmentTag,
  ExerciseFilterControls,
  ExerciseMeta,
  NoExerciseMatches,
  useExerciseFilters,
} from './exercise-filters'

interface ExerciseLibraryProps {
  exercises: Exercise[]
  myEquipment: Equipment[]
}

export function ExerciseLibrary({ exercises, myEquipment }: ExerciseLibraryProps) {
  const filters = useExerciseFilters(exercises, myEquipment)

  return (
    <div className="space-y-5">
      <ExerciseFilterControls filters={filters} />

      {filters.results.length === 0 ? (
        <NoExerciseMatches />
      ) : (
        <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
          {filters.results.map((e) => (
            <li key={e.id}>
              <Link
                href={`/fitness/exercises/${e.slug}`}
                className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-stone-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">{e.name}</p>
                  <ExerciseMeta exercise={e} />
                </div>
                <EquipmentTag exercise={e} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
