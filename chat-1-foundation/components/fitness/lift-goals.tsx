import type { GoalWithSets } from '@/lib/data/wearables'
import { goalStatus } from '@/lib/wearables/goals'
import { shortDate } from '@/lib/wearables/view'

export function LiftGoals({ goals }: { goals: GoalWithSets[] }) {
  if (goals.length === 0) return null
  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-5">
      <h2 className="text-base font-semibold text-slate-800">Lift goals</h2>
      {goals.map((g) => {
        const s = goalStatus(g, g.sets)
        const pct = Math.round(s.progress * 100)
        return (
          <div key={g.label} className="mt-3">
            <div className="flex justify-between gap-2 text-sm">
              <span className="text-slate-700">{g.label}</span>
              <span className="tabular-nums text-slate-500">{pct}%</span>
            </div>
            <div className="my-1 h-2 overflow-hidden rounded-full bg-stone-200">
              <div className="h-full rounded-full bg-emerald-400" style={{ width: `${pct}%` }} />
            </div>
            <p className="text-xs text-slate-500">
              {Math.round(s.weight)} lb × {s.reps} ({s.date ? shortDate(s.date) : 'starting point, not logged yet'}), goal{' '}
              {g.goalLowLb} to {g.goalHighLb} lb × {g.repMin} to {g.repMax}
            </p>
            <p className="text-xs text-slate-700">Next: {s.next}</p>
          </div>
        )
      })}
    </section>
  )
}
