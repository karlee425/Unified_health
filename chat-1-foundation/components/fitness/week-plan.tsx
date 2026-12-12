'use client'

import { useSyncExternalStore } from 'react'
import { WEEKDAYS, weekdayIndex } from '@/lib/fitness/program'
import { cx } from '@/lib/utils'
import { StartWorkoutButton } from './start-workout-button'

interface WeekDay {
  id: string
  day_index: number
  name: string
  exerciseCount: number
}

const subscribe = () => () => {}

/** The active program's week. "Today" comes from the phone's clock, not the server's. */
export function WeekPlan({ days, canStart }: { days: WeekDay[]; canStart: boolean }) {
  const today = useSyncExternalStore(
    subscribe,
    () => weekdayIndex(new Date()),
    () => -1,
  )
  const todays = days.find((d) => d.day_index === today)

  return (
    <div className="space-y-4">
      {today >= 0 && (
        <div className="rounded-3xl border border-sage-200 bg-sage-50 p-5">
          {todays ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-sage-700">Today</p>
                <p className="text-lg font-semibold text-slate-800">{todays.name}</p>
                <p className="text-sm text-slate-600">
                  {todays.exerciseCount} {todays.exerciseCount === 1 ? 'exercise' : 'exercises'}
                </p>
              </div>
              {canStart && <StartWorkoutButton programWorkoutId={todays.id} label="Start workout" />}
            </div>
          ) : (
            <p className="text-sm text-slate-700">
              Nothing planned for {WEEKDAYS[today]}. Rest well, or start any day below.
            </p>
          )}
        </div>
      )}

      <ul className="divide-y divide-stone-100 overflow-hidden rounded-3xl border border-stone-200 bg-white">
        {WEEKDAYS.map((weekday, i) => {
          const day = days.find((d) => d.day_index === i)
          return (
            <li
              key={weekday}
              className={cx('flex items-center gap-3 px-4 py-3', i === today && 'bg-stone-50')}
            >
              <span className="w-10 shrink-0 text-sm font-medium text-slate-500">{weekday.slice(0, 3)}</span>
              <span
                className={cx('min-w-0 flex-1 truncate text-sm', day ? 'text-slate-800' : 'text-slate-400')}
              >
                {day ? day.name : 'Rest'}
              </span>
              {day && canStart && i !== today && (
                <StartWorkoutButton programWorkoutId={day.id} label="Start" variant="secondary" />
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
