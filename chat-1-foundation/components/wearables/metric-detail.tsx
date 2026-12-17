'use client'

import { mean, readinessAt, DEFAULT_SETTINGS, type Day, type Settings } from '@/lib/wearables/readiness'
import { useSettings } from '@/lib/wearables/use-settings'
import { fmt, shortDate, type Metric } from '@/lib/wearables/view'

const card = 'rounded-2xl border border-stone-200 bg-white p-4'
const label = 'text-[11px] uppercase tracking-[0.14em] text-slate-500'

const FIELDS: [keyof Settings, string][] = [
  ['pushLine', 'Push line'],
  ['wRecovery', 'Weight: recovery'],
  ['wSleep', 'Weight: sleep'],
  ['wStrain', 'Weight: strain'],
  ['strainPenalty', 'Strain penalty'],
  ['recentDays', 'Recent days'],
  ['usualDays', 'Usual days'],
]

const TITLES: Record<Metric, { name: string; unit: string; digits: number; note: string }> = {
  readiness: {
    name: 'Readiness',
    unit: '',
    digits: 0,
    note: 'Modeled here, not a WHOOP score: a weighted average of recovery, sleep (hours asleep ÷ hours needed, capped at 100) and strain balance (100 minus a penalty when recent strain runs above usual).',
  },
  recovery: { name: 'Recovery', unit: '%', digits: 0, note: 'Measured by WHOOP each morning.' },
  sleep: { name: 'Sleep', unit: 'h', digits: 1, note: 'Time asleep as measured by WHOOP, against the sleep it says you needed.' },
  strain: { name: 'Strain', unit: '', digits: 1, note: 'Measured by WHOOP. Today’s figure keeps rising until the day ends.' },
}

export function MetricDetail({ metric, days }: { metric: Metric; days: Day[] }) {
  const [settings, update] = useSettings()
  const meta = TITLES[metric]
  const valueAt = (i: number) => {
    const d = days[i]
    if (metric === 'readiness') return readinessAt(days, i, settings)?.score ?? null
    if (metric === 'recovery') return d.recovery
    if (metric === 'sleep') return d.asleepHours
    return d.strainFinal ? d.strain : null
  }

  const last = days.length - 1
  const d = days[last]
  const now = metric === 'strain' ? d.strain : valueAt(last)
  const usual = mean(days.slice(Math.max(0, last - 30), last).map((_, i) => valueAt(Math.max(0, last - 30) + i)))
  const trend = days
    .map((x, i) => ({ date: x.date, value: valueAt(i) }))
    .slice(-28)
    .filter((x): x is { date: string; value: number } => x.value !== null)
  const max = Math.max(...trend.map((t) => t.value), 1)
  const points = trend
    .map((t, i) => `${4 + (i / Math.max(1, trend.length - 1)) * 392},${104 - (t.value / max) * 96}`)
    .join(' ')
  const r = readinessAt(days, last, settings)

  const feeds: [string, string][] =
    metric === 'readiness' && r
      ? [
          ['Recovery', `${Math.round(r.recovery)} of 100`],
          ['Sleep', `${Math.round(r.sleep)} of 100`],
          ['Strain balance', `${Math.round(r.strain)} of 100`],
        ]
      : metric === 'recovery'
        ? [
            ['Heart rate variability', `${fmt(d.hrv)} ms · usual ${fmt(mean(days.slice(-31, -1).map((x) => x.hrv)))}`],
            ['Resting heart rate', `${fmt(d.restingHr)} bpm · usual ${fmt(mean(days.slice(-31, -1).map((x) => x.restingHr)))}`],
          ]
        : metric === 'sleep'
          ? [
              ['Asleep', `${fmt(d.asleepHours, 1)} h`],
              ['Needed', `${fmt(d.needHours, 1)} h`],
            ]
          : metric === 'strain' && r
            ? [['Recent ÷ usual strain', r.strainRatio.toFixed(2)]]
            : []

  return (
    <div className="space-y-3">
      <div>
        <p className={label}>
          {meta.name} · {shortDate(d.date)}
        </p>
        <h1 className="mt-1 text-3xl font-bold text-slate-800">
          {fmt(now, meta.digits)} {meta.unit}
        </h1>
        <p className="text-sm text-slate-500">
          Prior 30 days: {fmt(usual, meta.digits)} {meta.unit}
        </p>
      </div>

      {trend.length > 1 && (
        <section className={card}>
          <p className={label}>Last 4 weeks</p>
          <svg viewBox="0 0 400 108" className="mt-3 w-full" role="img" aria-label={`${meta.name} over the last 4 weeks`}>
            <polyline fill="none" className="stroke-sage-600" strokeWidth="2.5" points={points} />
          </svg>
          <div className="flex justify-between text-xs text-slate-500">
            <span>{shortDate(trend[0].date)}</span>
            <span>{shortDate(trend[trend.length - 1].date)}</span>
          </div>
        </section>
      )}

      {feeds.length > 0 && (
        <section className={card}>
          <p className={label}>What feeds it</p>
          <dl className="mt-2 space-y-2 text-sm">
            {feeds.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-slate-700">{k}</dt>
                <dd className="tabular-nums text-slate-500">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <p className="text-xs text-slate-500">{meta.note}</p>

      {metric === 'readiness' && (
        <details className={card}>
          <summary className={`${label} cursor-pointer`}>Settings</summary>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {FIELDS.map(([key, name]) => (
              <label key={key} className="text-xs text-slate-500">
                {name}
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={settings[key]}
                  onChange={(e) => update({ ...settings, [key]: Math.max(0, Number(e.target.value)) })}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-stone-50 p-2 text-base text-slate-800"
                />
              </label>
            ))}
          </div>
          <button type="button" onClick={() => update(DEFAULT_SETTINGS)} className="mt-3 w-full rounded-lg border border-stone-300 p-2 text-sm">
            Reset
          </button>
        </details>
      )}
    </div>
  )
}
