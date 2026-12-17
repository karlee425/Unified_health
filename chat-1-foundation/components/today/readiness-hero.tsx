'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Orb } from '@/components/wearables/orb'
import { todayIn } from '@/lib/nutrition/logging'
import { APP_TIME_ZONE } from '@/lib/constants'
import { readinessAt, type Day } from '@/lib/wearables/readiness'
import { useSettings } from '@/lib/wearables/use-settings'
import { fmt, scoreColor, shortDate } from '@/lib/wearables/view'

/** The morning call, the readiness orb, then recovery, sleep and strain. */
export function ReadinessHero({ days }: { days: Day[] }) {
  const [settings] = useSettings()
  const [today, setToday] = useState<string | null>(null)
  useEffect(() => setToday(todayIn(APP_TIME_ZONE)), [])

  const last = days.length - 1
  const d = days[last]
  const r = readinessAt(days, last, settings)
  const margin = r ? r.score - settings.pushLine : null
  const headline =
    margin === null
      ? 'Not enough data to make a call.'
      : margin >= 0
        ? 'Push today. Add weight where you hit your top reps.'
        : 'Hold your loads today. Match last time.'

  const tiles = [
    { href: 'recovery', label: 'Recovery', value: fmt(d.recovery), unit: '%' },
    { href: 'sleep', label: 'Sleep', value: fmt(d.asleepHours, 1), unit: 'h' },
    { href: 'strain', label: d.strainFinal ? 'Strain' : 'Strain so far', value: fmt(d.strain, 1), unit: '' },
  ]

  return (
    <section className="space-y-3">
      <div>
        <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Data for {shortDate(d.date)}</p>
        <h1 className="mt-1 text-2xl font-bold leading-tight text-slate-800">{headline}</h1>
        {r && <p className="mt-1 text-sm text-slate-500">How you feel outranks this.</p>}
      </div>
      {today !== null && d.date !== today && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Old data: the latest reading is from {shortDate(d.date)}. Open the WHOOP app, wait for the next sync, then refresh.
        </p>
      )}
      <Link href="/wearables/readiness" aria-label="Readiness details" className="block">
        <Orb color={scoreColor(margin)} value={r ? String(r.score) : '--'} caption="READINESS" />
      </Link>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <Link key={t.href} href={`/wearables/${t.href}`} className="rounded-2xl border border-stone-200 bg-white px-3 py-2.5">
            <span className="block text-xs text-slate-500">{t.label}</span>
            <span className="block text-2xl font-bold tabular-nums text-slate-800">
              {t.value} <span className="text-xs font-normal text-slate-500">{t.unit}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
