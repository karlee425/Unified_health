'use client'

import { useState, useTransition } from 'react'
import { Plus, Sparkles, Trash2 } from 'lucide-react'
import { analyzeRecipe, saveRecipe } from '@/app/(app)/nutrition/recipes/actions'
import { Button, Notice, TextField } from '@/components/ui/form'
import type { Ingredient } from '@/lib/nutrition/recipes'
import { perServing, recipeTotals } from '@/lib/nutrition/recipes'

type Row = { [K in keyof Ingredient]: string }
const NUM_KEYS = ['calories', 'protein_g', 'carbs_g', 'fats_g'] as const
const NUM_LABELS: Record<(typeof NUM_KEYS)[number], string> = {
  calories: 'kcal',
  protein_g: 'Protein g',
  carbs_g: 'Carbs g',
  fats_g: 'Fat g',
}

const toRow = (i: Ingredient): Row => ({
  name: i.name,
  amount: i.amount,
  calories: String(i.calories),
  protein_g: String(i.protein_g),
  carbs_g: String(i.carbs_g),
  fats_g: String(i.fats_g),
})
const blank = (): Row => ({ name: '', amount: '', calories: '', protein_g: '', carbs_g: '', fats_g: '' })
const toIngredient = (r: Row): Ingredient => ({
  name: r.name.trim(),
  amount: r.amount.trim(),
  calories: Number(r.calories || 0),
  protein_g: Number(r.protein_g || 0),
  carbs_g: Number(r.carbs_g || 0),
  fats_g: Number(r.fats_g || 0),
})

interface RecipeEditorProps {
  aiEnabled: boolean
  initial?: { id: string; name: string; total_servings: number; ingredients: Ingredient[] }
}

export function RecipeEditor({ aiEnabled, initial }: RecipeEditorProps) {
  const [text, setText] = useState('')
  const [name, setName] = useState(initial?.name ?? '')
  const [servings, setServings] = useState(initial ? String(initial.total_servings) : '')
  const [rows, setRows] = useState<Row[]>(initial ? initial.ingredients.map(toRow) : [])
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reading, startRead] = useTransition()
  const [saving, startSave] = useTransition()
  const [source, setSource] = useState<string | null>(null)

  const read = () =>
    startRead(async () => {
      setError(null)
      const result = await analyzeRecipe(text)
      if ('error' in result) return setError(result.error)
      setName(result.name)
      setServings(String(result.servings))
      setRows(result.ingredients.map(toRow))
      setSource(text)
      setNote(
        [
          result.servingsAssumed ? "The recipe didn't say how many servings, so I assumed 4. Change it if needed." : '',
          result.note,
        ]
          .filter(Boolean)
          .join(' ') || null
      )
    })

  const update = (i: number, key: keyof Row, value: string) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [key]: value } : r)))

  const ingredients = rows.map(toIngredient).filter((i) => i.name)
  const servingsNum = Number(servings)
  const per = ingredients.length && servingsNum > 0 ? perServing(recipeTotals(ingredients), servingsNum) : null

  const save = () =>
    startSave(async () => {
      setError(null)
      const result = await saveRecipe(
        { name, total_servings: servingsNum, ingredients, source_text: source },
        initial?.id
      )
      if (result?.error) setError(result.error)
    })

  const showForm = rows.length > 0 || initial

  return (
    <div className="space-y-5">
      {!initial && (
        <section className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
          {aiEnabled ? (
            <>
              <label htmlFor="recipe-text" className="block text-sm font-medium text-slate-700">
                Paste a recipe
              </label>
              <p className="text-xs text-slate-500">
                The ingredient list with amounts, and how many servings it makes. Copy it from any website or card.
              </p>
              <textarea
                id="recipe-text"
                rows={8}
                maxLength={8000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={'Chicken burrito bowls (serves 4)\n1.5 lb chicken breast\n1.5 cups white rice\n1 can black beans\n2 tbsp olive oil'}
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 shadow-sm placeholder:text-stone-400 focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
              />
              <div className="flex flex-wrap gap-2">
                <Button onClick={read} disabled={reading || text.trim().length < 10}>
                  <Sparkles className="mr-1.5 h-4 w-4" aria-hidden />
                  {reading ? 'Reading the recipe…' : 'Read recipe'}
                </Button>
                {rows.length === 0 && (
                  <Button variant="ghost" onClick={() => setRows([blank()])}>
                    Enter it myself
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              <Notice tone="info">
                Reading pasted recipes switches on once the AI is working. For now, add the ingredients and their
                numbers yourself; the per-serving maths and portion advice work the same.
              </Notice>
              {rows.length === 0 && (
                <Button variant="secondary" onClick={() => setRows([blank()])}>
                  Enter it myself
                </Button>
              )}
            </>
          )}
        </section>
      )}

      {error && <Notice>{error}</Notice>}

      {showForm && (
        <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
          {note && <p className="text-xs text-slate-500">{note}</p>}
          <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
            <TextField label="Recipe name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
            <TextField
              label="Servings it makes"
              inputMode="decimal"
              value={servings}
              onChange={(e) => setServings(e.target.value.replace(/[^\d.]/g, ''))}
            />
          </div>

          <div>
            <h3 className="text-sm font-medium text-slate-700">Ingredients (whole recipe)</h3>
            <ul className="mt-2 space-y-3">
              {rows.map((r, i) => (
                <li key={i} className="space-y-2 rounded-2xl bg-stone-50 p-3">
                  <div className="flex gap-2">
                    <input
                      aria-label="Ingredient"
                      value={r.name}
                      onChange={(e) => update(i, 'name', e.target.value)}
                      placeholder="Ingredient"
                      maxLength={120}
                      className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                    <input
                      aria-label="Amount"
                      value={r.amount}
                      onChange={(e) => update(i, 'amount', e.target.value)}
                      placeholder="Amount"
                      maxLength={60}
                      className="w-28 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-200 hover:text-slate-600"
                      aria-label={`Remove ${r.name || 'this ingredient'}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {NUM_KEYS.map((key) => (
                      <label key={key} className="text-xs text-slate-500">
                        {NUM_LABELS[key]}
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
            <Button variant="ghost" className="mt-2" onClick={() => setRows((rs) => [...rs, blank()])}>
              <Plus className="mr-1 h-4 w-4" aria-hidden /> Add an ingredient
            </Button>
          </div>

          {per && (
            <p className="rounded-2xl bg-sage-50 p-3 text-sm tabular-nums text-sage-900">
              Per serving: {per.calories} kcal · P {per.protein_g} g · C {per.carbs_g} g · F {per.fats_g} g
            </p>
          )}

          <Button onClick={save} disabled={saving || !name.trim() || !per}>
            {saving ? 'Saving…' : initial ? 'Save changes' : 'Save recipe'}
          </Button>
        </section>
      )}
    </div>
  )
}
