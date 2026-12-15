'use client'

import { useState, useTransition } from 'react'
import { Bookmark, Sparkles, Trash2 } from 'lucide-react'
import { deleteFoodLog, saveMeal } from '@/app/(app)/nutrition/log-actions'
import { Button, Notice } from '@/components/ui/form'
import type { FoodLog } from '@/lib/data/food'
import { MEAL_SLOTS, MEAL_SLOT_LABELS, roundMacros, sumMacros, type MealSlot } from '@/lib/nutrition/logging'

/** The day's entries, grouped by meal, with delete and "save as a meal". */
export function DayLog({ logs }: { logs: FoodLog[] }) {
  const [error, setError] = useState<string | null>(null)

  if (logs.length === 0) {
    return (
      <section className="rounded-3xl border border-dashed border-stone-300 p-5 text-sm text-slate-500">
        Nothing logged for this day yet.
      </section>
    )
  }

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-slate-800">Logged</h2>
      {error && <Notice>{error}</Notice>}
      {MEAL_SLOTS.map((slot) => {
        const items = logs.filter((l) => l.meal_slot === slot)
        if (items.length === 0) return null
        return <SlotCard key={slot} slot={slot} items={items} onError={setError} />
      })}
    </section>
  )
}

function SlotCard({ slot, items, onError }: { slot: MealSlot; items: FoodLog[]; onError: (e: string | null) => void }) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()
  const total = roundMacros(sumMacros(items))

  const remove = (id: string) => {
    setBusyId(id)
    startTransition(async () => {
      const result = await deleteFoodLog(id)
      setBusyId(null)
      onError(result?.error ?? null)
    })
  }

  const save = () =>
    startTransition(async () => {
      const result = await saveMeal({ name, meal_slot: slot, entry_ids: items.map((i) => i.id) })
      if (result?.error) return onError(result.error)
      onError(null)
      setNaming(false)
      setSaved(true)
      setName('')
    })

  return (
    <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-sm font-semibold text-slate-800">{MEAL_SLOT_LABELS[slot]}</h3>
        <span className="text-xs tabular-nums text-slate-500">
          {total.calories} kcal · P {total.protein_g} g · C {total.carbs_g} g · F {total.fats_g} g
        </span>
      </div>
      <ul className="mt-2 divide-y divide-stone-100">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-700">
                {item.food_name}
                {item.entry_method === 'nlp_text' && (
                  <Sparkles className="ml-1 inline h-3.5 w-3.5 text-sage-500" aria-label="AI estimate" />
                )}
              </p>
              <p className="text-xs tabular-nums text-slate-500">
                {Math.round(item.calories)} kcal · P {Math.round(item.protein_g)} · C {Math.round(item.carbs_g)} · F{' '}
                {Math.round(item.fats_g)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => remove(item.id)}
              disabled={busyId !== null}
              className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-stone-100 hover:text-slate-600 disabled:opacity-40"
              aria-label={`Delete ${item.food_name}`}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>

      {naming ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            aria-label="Meal name"
            autoFocus
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && name.trim() && save()}
            placeholder={`e.g. Usual ${MEAL_SLOT_LABELS[slot].toLowerCase().replace(/s$/, '')}`}
            className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
          <Button onClick={save} disabled={pending || !name.trim()} className="px-4 py-2">
            {pending ? 'Saving…' : 'Save'}
          </Button>
          <Button variant="ghost" onClick={() => setNaming(false)} className="px-3 py-2">
            Cancel
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setNaming(true)
            setSaved(false)
          }}
          className="mt-2 inline-flex items-center gap-1.5 text-sm text-sage-700 hover:text-sage-800"
        >
          <Bookmark className="h-4 w-4" aria-hidden />
          {saved ? 'Saved. Save again under another name' : 'Save as a meal'}
        </button>
      )}
    </div>
  )
}
