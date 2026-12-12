'use client'

import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'

function format(sec: number) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Sticky, quiet countdown. A short buzz on phones that support it; no sound, no red. */
export function RestTimer({
  endsAt,
  onExtend,
  onDismiss,
}: {
  endsAt: number | null
  onExtend: (sec: number) => void
  onDismiss: () => void
}) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (endsAt === null) return
    setNow(Date.now())
    let buzzed = false
    const t = setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (!buzzed && current >= endsAt) {
        buzzed = true
        navigator.vibrate?.(200)
      }
    }, 500)
    return () => clearInterval(t)
  }, [endsAt])

  if (endsAt === null) return null
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000))

  return (
    <div className="fixed inset-x-0 bottom-20 z-30 px-4 md:bottom-6">
      <div
        role="timer"
        aria-live="off"
        className="mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-stone-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur"
      >
        <Timer className="h-5 w-5 shrink-0 text-sage-600" aria-hidden />
        <span className="flex-1 text-sm text-slate-700">
          {left > 0 ? (
            <>
              Rest <span className="font-semibold tabular-nums">{format(left)}</span>
            </>
          ) : (
            'Rest done. Next set when you are ready.'
          )}
        </span>
        {left > 0 && (
          <button
            type="button"
            onClick={() => onExtend(30)}
            className="rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-stone-100"
          >
            +30 s
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg px-2 py-1 text-sm font-medium text-sage-700 hover:bg-sage-50"
        >
          {left > 0 ? 'Skip' : 'Close'}
        </button>
      </div>
    </div>
  )
}
