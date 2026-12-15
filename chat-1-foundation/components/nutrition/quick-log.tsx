'use client'

import { useState, useTransition } from 'react'
import { Minus, Plus, Sparkles, Trash2 } from 'lucide-react'
import {
  estimateMealAction,
  logEntries,
  logPortions,
  deleteSavedMeal,
  logSavedMeal,
} from '@/app/(app)/nutrition/log-actions'
import { Button, Notice, SegmentedControl } from '@/components/ui/form'
import type { SavedMeal } from '@/lib/data/food'
import {
  HAND_PORTIONS,
  MEAL_SLOTS,
  MEAL_SLOT_LABELS,
  PORTION_KINDS,
  portionsToEntry,
  roundMacros,
  sumMacros,
  type FoodEntryInput,
  type MealSlot,
  type PortionKind,
} from '@/lib/nutrition/logging'
import { cx } from '@/lib/utils'

type Mode = 'describe' | 'portions' | 'saved'

const SLOT_OPTIONS = MEAL_SLOTS.map((s) => ({ value: s, label: MEAL_SLOT_LABELS[s].replace('Snacks', 'Snack') }))

interface QuickLogProps {
  date: string
  defaultSlot: MealSlot
  savedMeals: SavedMeal[]
  aiEnabled: boolean
}

export function QuickLog({ date, defaultSlot, savedMeals, aiEnabled }: QuickLogProps) {
  const [mode, setMode] = useState<Mode>(aiEnabled ? 'describe' : 'portions')
  const [slot, setSlot] = useState<MealSlot>(defaultSlot)
  const [message, setMessage] = useState<{ tone: 'gentle' | 'info'; text: string } | null>(null)

  const tabs: Array<{ value: Mode; label: string }> = [
    { value: 'describe', label: 'Describe it' },
    { value: 'portions', label: 'Hand portions' },
    { value: 'saved', label: `Saved meals${savedMeals.length ? ` (${savedMeals.length})` : ''}` },
  ]

  const done = (text: string) => setMessage({ tone: 'info', text })
  const fail = (text: string) => setMessage({ tone: 'gentle', text })

  return (
    <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
      <div>
        <h2 className="text-base font-semibold text-slate-800">Log food</h2>
        <p className="text-sm text-slate-500">As rough as you like. Close enough, most days, is what counts.</p>
      </div>

      <div role="tablist" aria-label="How to log" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={mode === t.value}
            onClick={() => {
              setMode(t.value)
              setMessage(null)
            }}
            className={cx(
              'rounded-full border px-3.5 py-1.5 text-sm transition',
              mode === t.value
                ? 'border-sage-600 bg-sage-600 text-white'
                : 'border-stone-300 bg-white text-slate-700 hover:bg-stone-50'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <SegmentedControl label="Meal" options={SLOT_OPTIONS} value={slot} onChange={setSlot} />

      {mode === 'describe' && (
        <DescribeTab key={`${date}-${slot}`} date={date} slot={slot} aiEnabled={aiEnabled} onDone={done} onError={fail} />
      )}
      {mode === 'portions' && <PortionsTab date={date} slot={slot} onDone={done} onError={fail} />}
      {mode === 'saved' && (
        <SavedTab date={date} slot={slot} meals={savedMeals} onDone={done} onError={fail} />
      )}

      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </section>
  )
}

interface TabProps {
  date: string
  slot: MealSlot
  onDone: (text: string) => void
  onError: (text: string) => void
}

/* ------------------------------------------------------------- describe */

type Row = { [K in keyof FoodEntryInput]: string }

const toRow = (e: FoodEntryInput): Row => ({
  food_name: e.food_name,
  calories: String(e.calories),
  protein_g: String(e.protein_g),
  carbs_g: String(e.carbs_g),
  fats_g: String(e.fats_g),
})
const blankRow = (): Row => ({ food_name: '', calories: '', protein_g: '', carbs_g: '', fats_g: '' })
const toEntry = (r: Row): FoodEntryInput => ({
  food_name: r.food_name.trim(),
  calories: Number(r.calories || 0),
  protein_g: Number(r.protein_g || 0),
  carbs_g: Number(r.carbs_g || 0),
  fats_g: Number(r.fats_g || 0),
})

function DescribeTab({ date, slot, aiEnabled, onDone, onError }: TabProps & { aiEnabled: boolean }) {
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [estimate, setEstimate] = useState<{ confidence: number; note: string; text: string } | null>(null)
  const [estimating, startEstimate] = useTransition()
  const [saving, startSave] = useTransition()

  const runEstimate = () =>
    startEstimate(async () => {
      const result = await estimateMealAction(text)
      if ('error' in result) return onError(result.error)
      setRows(result.entries.map(toRow))
      setEstimate({ confidence: result.confidence, note: result.note, text })
    })

  const update = (i: number, key: keyof Row, value: string) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [key]: value } : r)))

  const save = () =>
    startSave(async () => {
      const entries = rows.map(toEntry).filter((e) => e.food_name)
      const result = await logEntries({
        logged_date: date,
        meal_slot: slot,
        entry_method: estimate ? 'nlp_text' : 'quick_add',
        raw_input_text: estimate?.text ?? null,
        ai_confidence_score: estimate?.confidence ?? null,
        entries,
      })
      if (result?.error) return onError(result.error)
      onDone(`Logged ${entries.length} ${entries.length === 1 ? 'food' : 'foods'} to ${MEAL_SLOT_LABELS[slot].toLowerCase()}.`)
      setRows([])
      setText('')
      setEstimate(null)
    })

  const total = roundMacros(sumMacros(rows.map(toEntry)))

  return (
    <div className="space-y-3">
      {aiEnabled ? (
        <>
          <label htmlFor="meal-text" className="block text-sm font-medium text-slate-700">
            What did you eat?
          </label>
          <textarea
            id="meal-text"
            rows={3}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. 2 scrambled eggs, 2 slices sourdough with butter, a medium latte with oat milk"
            className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 shadow-sm placeholder:text-stone-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={runEstimate} disabled={estimating || text.trim().length < 3}>
              <Sparkles className="mr-1.5 h-4 w-4" aria-hidden />
              {estimating ? 'Estimating…' : 'Estimate'}
            </Button>
            {rows.length === 0 && (
              <Button variant="ghost" onClick={() => setRows([blankRow()])}>
                Enter numbers myself
              </Button>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-2">
          <Notice tone="info">
            Describing a meal in your own words switches on once the AI key is added. Hand portions and saved meals
            work now, or enter the numbers yourself.
          </Notice>
          {rows.length === 0 && (
            <Button variant="secondary" onClick={() => setRows([blankRow()])}>
              Enter numbers myself
            </Button>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="space-y-3">
          {estimate && (
            <p className="text-xs text-slate-500">
              Estimate · {estimate.confidence >= 0.8 ? 'fairly confident' : estimate.confidence >= 0.5 ? 'reasonable guess' : 'rough guess'}.
              Adjust anything that looks off before logging.{estimate.note ? ` ${estimate.note}` : ''}
            </p>
          )}
          <ul className="space-y-3">
            {rows.map((r, i) => (
              <li key={i} className="space-y-2 rounded-2xl bg-stone-50 p-3">
                <div className="flex gap-2">
                  <input
                    aria-label="Food"
                    value={r.food_name}
                    onChange={(e) => update(i, 'food_name', e.target.value)}
                    placeholder="Food"
                    maxLength={120}
                    className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-200 hover:text-slate-600"
                    aria-label={`Remove ${r.food_name || 'this food'}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      ['calories', 'kcal'],
                      ['protein_g', 'Protein g'],
                      ['carbs_g', 'Carbs g'],
                      ['fats_g', 'Fat g'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="text-xs text-slate-500">
                      {label}
                      <input
                        inputMode="decimal"
                        value={r[key]}
                        onChange={(e) => update(i, key, e.target.value.replace(/[^\d.]/g, ''))}
                        className="mt-0.5 w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm tabular-nums text-slate-800"
                      />
                    </label>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" onClick={() => setRows((rs) => [...rs, blankRow()])}>
              <Plus className="mr-1 h-4 w-4" aria-hidden /> Add a food
            </Button>
            <span className="text-xs tabular-nums text-slate-500">
              {total.calories} kcal · P {total.protein_g} · C {total.carbs_g} · F {total.fats_g}
            </span>
          </div>
          <Button onClick={save} disabled={saving || rows.every((r) => !r.food_name.trim())} className="w-full sm:w-auto">
            {saving ? 'Logging…' : `Log to ${MEAL_SLOT_LABELS[slot].toLowerCase()}`}
          </Button>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------- portions */

function PortionsTab({ date, slot, onDone, onError }: TabProps) {
  const empty: Record<PortionKind, number> = { protein: 0, carbs: 0, veg: 0, fats: 0 }
  const [counts, setCounts] = useState(empty)
  const [pending, startTransition] = useTransition()
  const any = PORTION_KINDS.some((k) => counts[k] > 0)
  const preview = any ? portionsToEntry(counts) : null

  const step = (kind: PortionKind, delta: number) =>
    setCounts((c) => ({ ...c, [kind]: Math.min(10, Math.max(0, c[kind] + delta)) }))

  const save = () =>
    startTransition(async () => {
      const result = await logPortions({ logged_date: date, meal_slot: slot, ...counts })
      if (result?.error) return onError(result.error)
      onDone(`Logged to ${MEAL_SLOT_LABELS[slot].toLowerCase()}.`)
      setCounts(empty)
    })

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Use your own hand as the measuring cup. Half portions are fine.</p>
      <ul className="space-y-2">
        {PORTION_KINDS.map((kind) => (
          <li key={kind} className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-800">{HAND_PORTIONS[kind].label}</p>
              <p className="truncate text-xs text-slate-500">{HAND_PORTIONS[kind].example}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => step(kind, -0.5)}
                disabled={counts[kind] === 0}
                className="grid h-9 w-9 place-items-center rounded-full border border-stone-300 bg-white text-slate-600 disabled:opacity-40"
                aria-label={`Less ${HAND_PORTIONS[kind].label.toLowerCase()}`}
              >
                <Minus className="h-4 w-4" aria-hidden />
              </button>
              <span className="w-8 text-center text-base font-semibold tabular-nums text-slate-800" aria-live="polite">
                {counts[kind]}
              </span>
              <button
                type="button"
                onClick={() => step(kind, 0.5)}
                className="grid h-9 w-9 place-items-center rounded-full border border-sage-300 bg-sage-50 text-sage-700"
                aria-label={`More ${HAND_PORTIONS[kind].label.toLowerCase()}`}
              >
                <Plus className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ul>
      {preview && (
        <p className="text-xs tabular-nums text-slate-500">
          About {preview.calories} kcal · P {preview.protein_g} g · C {preview.carbs_g} g · F {preview.fats_g} g
        </p>
      )}
      <Button onClick={save} disabled={!any || pending}>
        {pending ? 'Logging…' : `Log to ${MEAL_SLOT_LABELS[slot].toLowerCase()}`}
      </Button>
    </div>
  )
}

/* ---------------------------------------------------------------- saved */

function SavedTab({ date, slot, meals, onDone, onError }: TabProps & { meals: SavedMeal[] }) {
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  if (meals.length === 0) {
    return (
      <p className="text-sm text-slate-600">
        No saved meals yet. After you log a meal you eat often, tap <span className="font-medium">Save as a meal</span>{' '}
        under it, and it will appear here for one-tap logging.
      </p>
    )
  }

  const sorted = [...meals].sort((a, b) => Number(b.meal_slot === slot) - Number(a.meal_slot === slot))

  return (
    <ul className="space-y-2">
      {sorted.map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-800">{m.name}</p>
            <p className="text-xs tabular-nums text-slate-500">
              {Math.round(m.total_calories)} kcal · P {Math.round(m.total_protein_g)} g · {m.items.length}{' '}
              {m.items.length === 1 ? 'item' : 'items'}
            </p>
          </div>
          <Button
            variant="secondary"
            className="shrink-0 px-4 py-2"
            disabled={pendingId !== null}
            onClick={() => {
              setPendingId(m.id)
              startTransition(async () => {
                const result = await logSavedMeal({ meal_id: m.id, logged_date: date, meal_slot: slot })
                setPendingId(null)
                if (result?.error) return onError(result.error)
                onDone(`Logged ${m.name} to ${MEAL_SLOT_LABELS[slot].toLowerCase()}.`)
              })
            }}
          >
            {pendingId === m.id ? 'Logging…' : 'Log'}
          </Button>
          <button
            type="button"
            disabled={pendingId !== null}
            onClick={() => {
              if (!window.confirm(`Remove "${m.name}" from saved meals? Past logs stay.`)) return
              setPendingId(m.id)
              startTransition(async () => {
                const result = await deleteSavedMeal(m.id)
                setPendingId(null)
                if (result?.error) onError(result.error)
              })
            }}
            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-stone-200 hover:text-slate-600"
            aria-label={`Remove saved meal ${m.name}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  )
}
