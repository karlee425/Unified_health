'use client'

import { useEffect, useState } from 'react'
import { Orb } from './orb'
import type { GoalWithSets } from '@/lib/data/wearables'
import { goalStatus } from '@/lib/wearables/goals'
import { DEFAULT_SETTINGS, mean, readinessAt, type Day, type Settings } from '@/lib/wearables/readiness'

const STORAGE_KEY = 'wearables-settings-v1'
const GREEN = [40, 224, 123] as const
const AMBER = [255, 184, 64] as const
const RED = [255, 92, 92] as const

const FIELDS: [keyof Settings, string][] = [
  ['pushLine', 'Push line'],
  ['wRecovery', 'Weight: recovery'],
  ['wSleep', 'Weight: sleep'],
  ['wStrain', 'Weight: strain'],
  ['strainPenalty', 'Strain penalty'],
  ['recentDays', 'Recent days'],
  ['usualDays', 'Usual days'],
]

const shortDate = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

const localToday = () => {
  const n = new Date()
  return new Date(n.getTime() - n.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export function WearablesConsole({
  days,
  syncedAt,
  goals,
}: {
  days: Day[]
  syncedAt: string | null
  goals: GoalWithSets[]
}) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [today, setToday] = useState<string | null>(null) // set after mount so it is the phone's date

  useEffect(() => {
    setToday(localToday())
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) })
    } catch {
      // Storage can be unavailable; defaults are fine.
    }
  }, [])

  function update(next: Settings) {
    setSettings(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Not saved, still applied.
    }
  }

  const last = days.length - 1
  const d = days[last]
  const r = readinessAt(days, last, settings)
  const margin = r ? r.score - settings.pushLine : 0
  const color = !r || margin >= 0 ? GREEN : margin >= -10 ? AMBER : RED
  const stale = today !== null && d.date !== today

  const headline = !r
    ? 'Not enough data to make a call.'
    : margin >= 0
      ? 'Push today. Add weight where you hit the top of your rep range.'
      : 'Hold your loads today. Match last time.'

  const prior = days.slice(Math.max(0, last - 30), last)
  const fmt = (v: number | null, digits = 0) => (v === null ? 'no data' : v.toFixed(digits))
  const tiles = [
    { label: 'Recovery', unit: '%', now: fmt(d.recovery), usual: fmt(mean(prior.map((x) => x.recovery))) },
    { label: 'HRV', unit: 'ms', now: fmt(d.hrv), usual: fmt(mean(prior.map((x) => x.hrv))) },
    { label: 'Resting HR', unit: 'bpm', now: fmt(d.restingHr), usual: fmt(mean(prior.map((x) => x.restingHr))) },
    { label: 'Asleep', unit: 'h', now: fmt(d.asleepHours, 1), usual: fmt(mean(prior.map((x) => x.asleepHours)), 1) },
  ]

  const trend = days
    .map((x, i) => ({ date: x.date, value: readinessAt(days, i, settings)?.score ?? null }))
    .slice(-56)
    .filter((x): x is { date: string; value: number } => x.value !== null)
  const px = (i: number) => 4 + (i / Math.max(1, trend.length - 1)) * 392
  const py = (v: number) => 112 - v

  const card = 'rounded-2xl border border-slate-800 bg-slate-900 p-4'
  const label = 'font-mono text-[11px] uppercase tracking-[0.16em] text-slate-400'

  return (
    <div className="space-y-3 rounded-3xl bg-slate-950 p-3 text-slate-100 md:p-5">
      <section className={card} style={{ borderColor: `rgb(${color.join(',')})` }}>
        {stale && (
          <p className="mb-3 rounded-lg border border-amber-400 bg-amber-950 px-3 py-2 text-sm text-amber-200">
            Old data: the latest reading is from {shortDate(d.date)}. Open the WHOOP app, wait for the next sync, then refresh.
          </p>
        )}
        <p className={label}>Data for {shortDate(d.date)}</p>
        <p className="mt-2 text-2xl font-bold leading-tight">{headline}</p>
        {r && (
          <p className="mt-2 text-sm text-slate-400">
            Readiness {r.score}, {Math.abs(margin)} {margin >= 0 ? 'above' : 'below'} your push line of {settings.pushLine}. How you
            feel outranks this.
          </p>
        )}
      </section>

      <Orb color={color} value={r ? String(r.score) : '--'} caption="READINESS" />

      {r && (
        <section className={card}>
          <p className={label}>What feeds the score</p>
          {(
            [
              ['Recovery', r.recovery, `${r.recovery}% from WHOOP`],
              ['Sleep', r.sleep, `${fmt(d.asleepHours, 1)} h of ${fmt(d.needHours, 1)} h need`],
              ['Strain balance', r.strain, `recent ÷ usual strain = ${r.strainRatio.toFixed(2)}`],
            ] as const
          ).map(([name, value, detail]) => (
            <div key={name} className="mt-3">
              <div className="flex justify-between text-sm">
                <span>{name}</span>
                <span className="tabular-nums">{Math.round(value)}</span>
              </div>
              <div className="my-1 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full bg-sky-500" style={{ width: `${value}%` }} />
              </div>
              <p className="text-xs text-slate-400">{detail}</p>
            </div>
          ))}
        </section>
      )}

      <section className="grid grid-cols-2 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className={card}>
            <p className="text-xs text-slate-400">{t.label}</p>
            <p className="text-2xl font-bold tabular-nums">
              {t.now} <span className="text-xs font-normal text-slate-400">{t.unit}</span>
            </p>
            <p className="text-xs text-slate-400">prior 30 days: {t.usual}</p>
          </div>
        ))}
      </section>

      {goals.length > 0 && (
        <section className={card}>
          <p className={label}>Lift goals</p>
          {goals.map((g) => {
            const s = goalStatus(g, g.sets)
            return (
              <div key={g.label} className="mt-3">
                <div className="flex justify-between gap-2 text-sm">
                  <span>{g.label}</span>
                  <span className="tabular-nums">{Math.round(s.progress * 100)}%</span>
                </div>
                <div className="my-1 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-emerald-400" style={{ width: `${s.progress * 100}%` }} />
                </div>
                <p className="text-xs text-slate-400">
                  {Math.round(s.weight)} lb × {s.reps} ({s.date ? shortDate(s.date) : 'starting point, not logged yet'}), goal{' '}
                  {g.goalLowLb} to {g.goalHighLb} lb × {g.repMin} to {g.repMax}
                </p>
                <p className="text-xs text-slate-200">Next: {s.next}</p>
              </div>
            )
          })}
        </section>
      )}

      {trend.length > 1 && (
        <section className={card}>
          <p className={label}>Readiness, last 8 weeks</p>
          <svg viewBox="0 0 400 118" className="mt-3 w-full" role="img" aria-label="Readiness over the last 8 weeks">
            <line x1="4" x2="396" y1={py(settings.pushLine)} y2={py(settings.pushLine)} stroke="#28e07b" strokeDasharray="4 4" />
            <polyline fill="none" stroke="#38bdf8" strokeWidth="2" points={trend.map((p, i) => `${px(i)},${py(p.value)}`).join(' ')} />
          </svg>
          <div className="flex justify-between text-xs text-slate-400">
            <span>{shortDate(trend[0].date)}</span>
            <span>dashed line = push line</span>
            <span>{shortDate(trend[trend.length - 1].date)}</span>
          </div>
        </section>
      )}

      <details className={card}>
        <summary className={`${label} cursor-pointer`}>Settings and formulas</summary>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {FIELDS.map(([key, name]) => (
            <label key={key} className="text-xs text-slate-400">
              {name}
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={settings[key]}
                onChange={(e) => update({ ...settings, [key]: Math.max(0, Number(e.target.value)) })}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-base text-slate-100"
              />
            </label>
          ))}
        </div>
        <button type="button" onClick={() => update(DEFAULT_SETTINGS)} className="mt-3 w-full rounded-lg border border-slate-700 p-2 text-sm">
          Reset
        </button>
        <div className="mt-3 space-y-2 text-xs text-slate-400">
          <p>
            Readiness is modeled: the weighted average of recovery, sleep (hours asleep ÷ WHOOP&apos;s hours needed, capped at 100) and
            strain balance (100 minus the penalty × how far recent strain ÷ usual strain is above 1).
          </p>
          <p>Goal progress is modeled: estimated one-rep max (weight × (1 + reps ÷ 30)) gained since the start, as a share of the gain the low end of the goal needs.</p>
          <p>Recovery, HRV, resting heart rate, sleep, sleep need and strain are measured by WHOOP.</p>
          {syncedAt && <p>Last sync: {new Date(syncedAt).toLocaleString('en-US', { timeZone: 'America/New_York' })} Eastern</p>}
        </div>
      </details>
    </div>
  )
}
