'use client'

import { useEffect, useState } from 'react'
import type { GroceryList as List } from '@/lib/nutrition/meal-plan'

const LB_PER_G = 1 / 453.592

/** The week's shopping. Ticks are kept on this device only. */
export function GroceryList({ weekStart, list, imperial }: { weekStart: string; list: List; imperial: boolean }) {
  const storageKey = `grocery:${weekStart}`
  const [checked, setChecked] = useState<Record<string, boolean>>({})

  useEffect(() => {
    try {
      setChecked(JSON.parse(localStorage.getItem(storageKey) ?? '{}'))
    } catch {
      setChecked({})
    }
  }, [storageKey])

  const toggle = (id: string) =>
    setChecked((c) => {
      const next = { ...c, [id]: !c[id] }
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {
        /* storage full or disabled: ticks just won't persist */
      }
      return next
    })

  const amount = (g: number) =>
    imperial && g >= 225 ? `${(g * LB_PER_G).toFixed(1)} lb` : imperial ? `${Math.round(g / 28.35)} oz` : `${g} g`

  const Row = ({ id, children }: { id: string; children: React.ReactNode }) => (
    <li>
      <label className="flex cursor-pointer items-start gap-3 py-1.5">
        <input
          type="checkbox"
          checked={Boolean(checked[id])}
          onChange={() => toggle(id)}
          className="mt-0.5 h-4 w-4 rounded border-stone-300 text-sage-600 focus:ring-sage-300"
        />
        <span className={checked[id] ? 'text-sm text-slate-400 line-through' : 'text-sm text-slate-700'}>{children}</span>
      </label>
    </li>
  )

  return (
    <div className="space-y-4">
      {list.recipes.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Cook</h3>
          <ul>
            {list.recipes.map((r) => (
              <Row key={r.id} id={`recipe:${r.id}`}>
                {r.name}: {r.batches === 1 ? '1 batch' : `${r.batches} batches`} for {r.meals}{' '}
                {r.meals === 1 ? 'meal' : 'meals'}. Buy its ingredients{r.batches > 1 ? ` ×${r.batches}` : ''}.
              </Row>
            ))}
          </ul>
        </div>
      )}
      {list.saved.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-800">For your saved meals</h3>
          <ul>
            {list.saved.map((s) => (
              <Row key={s.id} id={`saved:${s.id}`}>
                {s.name} ×{s.times}: {s.items.join(', ')}
              </Row>
            ))}
          </ul>
        </div>
      )}
      {list.foods.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Groceries</h3>
          <ul>
            {list.foods.map((f) => (
              <Row key={f.name} id={`food:${f.name}`}>
                {f.name} <span className="tabular-nums text-slate-500">· {amount(f.grams)}</span>
              </Row>
            ))}
          </ul>
          <p className="mt-1 text-xs text-slate-500">Weights are as eaten (cooked rice, cooked chicken and so on).</p>
        </div>
      )}
    </div>
  )
}
