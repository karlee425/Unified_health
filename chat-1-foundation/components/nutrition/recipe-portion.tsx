'use client'

import { useState, useTransition } from 'react'
import { Minus, Plus } from 'lucide-react'
import { deleteRecipe, logRecipePortion } from '@/app/(app)/nutrition/recipes/actions'
import { Button, Notice, SegmentedControl } from '@/components/ui/form'
import { MEAL_SLOTS, MEAL_SLOT_LABELS, type MacroTotals, type MealSlot } from '@/lib/nutrition/logging'
import { scale, type ServingAdvice } from '@/lib/nutrition/recipes'

const SLOT_OPTIONS = MEAL_SLOTS.map((s) => ({ value: s, label: MEAL_SLOT_LABELS[s].replace('Snacks', 'Snack') }))

interface RecipePortionProps {
  recipeId: string
  serving: MacroTotals
  /** Advice per meal slot, or null when there are no targets yet. */
  advice: Record<MealSlot, ServingAdvice> | null
  defaultSlot: MealSlot
}

export function RecipePortion({ recipeId, serving, advice, defaultSlot }: RecipePortionProps) {
  const [slot, setSlot] = useState<MealSlot>(defaultSlot)
  const [servings, setServings] = useState(advice ? advice[defaultSlot].servings : 1)
  const [message, setMessage] = useState<{ tone: 'gentle' | 'info'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const a = advice?.[slot]
  const m = scale(serving, servings)

  const pick = (s: MealSlot) => {
    setSlot(s)
    if (advice) setServings(advice[s].servings)
  }
  const step = (d: number) => setServings((v) => Math.min(10, Math.max(0.25, Math.round((v + d) * 4) / 4)))

  return (
    <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
      <h2 className="text-base font-semibold text-slate-800">How much to have</h2>
      <SegmentedControl label="For" options={SLOT_OPTIONS} value={slot} onChange={pick} />

      {a ? (
        <div className="rounded-2xl bg-sage-50 p-3 text-sm text-sage-900">
          <p className="font-medium">{a.summary}</p>
          <p className="mt-1 text-xs text-sage-800">
            Sized to your {MEAL_SLOT_LABELS[slot].toLowerCase().replace(/s$/, '')} budget of about{' '}
            {a.mealBudget.calories} kcal and {a.mealBudget.protein_g} g protein.
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-500">Set your daily targets to get a recommended portion for each meal.</p>
      )}

      <div className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 px-3 py-2.5">
        <div>
          <p className="text-sm font-medium text-slate-800">Servings</p>
          <p className="text-xs tabular-nums text-slate-500">
            {m.calories} kcal · P {m.protein_g} g · C {m.carbs_g} g · F {m.fats_g} g
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => step(-0.25)}
            className="grid h-9 w-9 place-items-center rounded-full border border-stone-300 bg-white text-slate-600"
            aria-label="Less"
          >
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <span className="w-12 text-center text-base font-semibold tabular-nums text-slate-800" aria-live="polite">
            {servings}
          </span>
          <button
            type="button"
            onClick={() => step(0.25)}
            className="grid h-9 w-9 place-items-center rounded-full border border-sage-300 bg-sage-50 text-sage-700"
            aria-label="More"
          >
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await logRecipePortion({ recipe_id: recipeId, servings, meal_slot: slot })
              setMessage(
                result?.error
                  ? { tone: 'gentle', text: result.error }
                  : { tone: 'info', text: `Logged to today's ${MEAL_SLOT_LABELS[slot].toLowerCase()}.` }
              )
            })
          }
        >
          {pending ? 'Logging…' : `Log to today's ${MEAL_SLOT_LABELS[slot].toLowerCase()}`}
        </Button>
        <Button
          variant="ghost"
          disabled={pending}
          onClick={() => {
            if (!window.confirm('Delete this recipe? Meals you already logged stay.')) return
            startTransition(async () => {
              const result = await deleteRecipe(recipeId)
              if (result?.error) setMessage({ tone: 'gentle', text: result.error })
            })
          }}
        >
          Delete recipe
        </Button>
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </section>
  )
}
