import type { MacroTotals } from '@/lib/nutrition/logging'
import { cx } from '@/lib/utils'

/** Protein-first summary of a day against targets. Server component. */
export function DaySummary({ eaten, targets }: { eaten: MacroTotals; targets: MacroTotals | null }) {
  if (!targets) {
    return (
      <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-sage-700">So far</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-800">
          {Math.round(eaten.protein_g)} g <span className="text-base font-normal text-slate-500">protein</span>
        </p>
        <p className="mt-1 text-sm text-slate-500 tabular-nums">
          {Math.round(eaten.calories).toLocaleString('en-US')} kcal · C {Math.round(eaten.carbs_g)} g · F{' '}
          {Math.round(eaten.fats_g)} g
        </p>
      </section>
    )
  }

  const proteinLeft = Math.round(targets.protein_g - eaten.protein_g)
  const kcalLeft = Math.round(targets.calories - eaten.calories)

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex items-center gap-5">
        <Ring value={eaten.protein_g} target={targets.protein_g} />
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-sage-700">Protein first</p>
          <p className="text-2xl font-semibold tabular-nums text-slate-800">
            {Math.round(eaten.protein_g)}
            <span className="text-base font-normal text-slate-500"> / {targets.protein_g} g</span>
          </p>
          <p className="text-sm text-slate-600">
            {proteinLeft > 0 ? `${proteinLeft} g to go` : 'Protein target reached'}
            {' · '}
            {kcalLeft >= 0
              ? `${kcalLeft.toLocaleString('en-US')} kcal left`
              : `${Math.abs(kcalLeft).toLocaleString('en-US')} kcal over`}
          </p>
        </div>
      </div>

      <dl className="mt-5 space-y-3">
        <Bar label="Calories" value={eaten.calories} target={targets.calories} unit="kcal" />
        <Bar label="Carbs" value={eaten.carbs_g} target={targets.carbs_g} unit="g" />
        <Bar label="Fat" value={eaten.fats_g} target={targets.fats_g} unit="g" />
      </dl>
    </section>
  )
}

function Ring({ value, target }: { value: number; target: number }) {
  const r = 34
  const c = 2 * Math.PI * r
  const pct = target > 0 ? Math.min(value / target, 1) : 0
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0 -rotate-90" role="img" aria-label={`${Math.round(pct * 100)}% of protein target`}>
      <circle cx="40" cy="40" r={r} fill="none" strokeWidth="9" className="stroke-stone-100" />
      <circle
        cx="40"
        cy="40"
        r={r}
        fill="none"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        className="stroke-sage-600 transition-[stroke-dashoffset]"
      />
    </svg>
  )
}

function Bar({ label, value, target, unit }: { label: string; value: number; target: number; unit: string }) {
  const pct = target > 0 ? value / target : 0
  return (
    <div>
      <div className="flex justify-between text-sm">
        <dt className="text-slate-600">{label}</dt>
        <dd className="tabular-nums text-slate-700">
          {Math.round(value).toLocaleString('en-US')}
          <span className="text-slate-400"> / {target.toLocaleString('en-US')} {unit}</span>
        </dd>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100" aria-hidden>
        <div
          className={cx('h-full rounded-full', pct > 1.1 ? 'bg-amber-400' : 'bg-sage-500')}
          style={{ width: `${Math.min(pct, 1) * 100}%` }}
        />
      </div>
    </div>
  )
}
