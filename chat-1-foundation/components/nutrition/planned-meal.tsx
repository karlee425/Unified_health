'use client'

import { useState, useTransition } from 'react'
import { Check, RefreshCw } from 'lucide-react'
import { logPlannedMeal, swapPlannedMeal } from '@/app/(app)/nutrition/week/actions'
import { MEAL_SLOT_LABELS, type MealSlot } from '@/lib/nutrition/logging'
import type { PlanItem } from '@/lib/nutrition/meal-plan'

interface PlannedMealProps {
  weekStart: string
  day: number
  slot: MealSlot
  item: PlanItem | null
  canSwap: boolean
  canLog: boolean
  imperial?: boolean
}

export function PlannedMeal({ weekStart, day, slot, item, canSwap, canLog, imperial = false }: PlannedMealProps) {
  const [busy, setBusy] = useState<'swap' | 'log' | null>(null)
  const [logged, setLogged] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const ref = { week_start: weekStart, day, slot }

  const run = (kind: 'swap' | 'log') => {
    setBusy(kind)
    setError(null)
    startTransition(async () => {
      const result = kind === 'swap' ? await swapPlannedMeal(ref) : await logPlannedMeal(ref)
      setBusy(null)
      if (result?.error) return setError(result.error)
      if (kind === 'log') setLogged(true)
      else setLogged(false)
    })
  }

  const label = MEAL_SLOT_LABELS[slot].replace('Snacks', 'Snack')

  return (
    <li className="py-2.5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
          {item ? (
            <>
              <p className="text-sm font-medium text-slate-800">
                {item.name}
                {item.kind !== 'template' && (
                  <span className="ml-1.5 rounded-full bg-sage-100 px-1.5 py-0.5 text-[10px] font-medium text-sage-800">
                    {item.kind === 'recipe' ? 'your recipe' : 'saved meal'}
                  </span>
                )}
              </p>
              <p className="text-xs text-slate-500">
                {imperial && item.portions
                  ? item.portions.map((p) => `${p.name} ${p.grams} g (${(p.grams / 28.35).toFixed(1)} oz)`).join(', ')
                  : item.detail}
                {item.addOn ? ` · add ${item.addOn.toLowerCase()}` : ''}
              </p>
              <p className="text-xs tabular-nums text-slate-500">
                {item.macros.calories} kcal · P {item.macros.protein_g} g · C {item.macros.carbs_g} g · F{' '}
                {item.macros.fats_g} g
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-500">Nothing planned</p>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          {canSwap && (
            <button
              type="button"
              onClick={() => run('swap')}
              disabled={busy !== null}
              className="grid h-9 w-9 place-items-center rounded-full border border-stone-300 bg-white text-slate-600 hover:bg-stone-50 disabled:opacity-50"
              aria-label={`Swap ${label.toLowerCase()}`}
              title="Swap for something else"
            >
              <RefreshCw className={busy === 'swap' ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
            </button>
          )}
          {canLog && item && (
            <button
              type="button"
              onClick={() => run('log')}
              disabled={busy !== null || logged}
              className="inline-flex h-9 items-center gap-1 rounded-full border border-sage-300 bg-sage-50 px-3 text-sm text-sage-800 hover:bg-sage-100 disabled:opacity-60"
            >
              {logged ? <Check className="h-4 w-4" aria-hidden /> : null}
              {logged ? 'Logged' : busy === 'log' ? 'Logging…' : 'Log'}
            </button>
          )}
        </div>
      </div>
      {error && <p className="mt-1 text-xs text-amber-800">{error}</p>}
    </li>
  )
}
