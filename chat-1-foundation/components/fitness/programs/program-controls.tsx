'use client'

import { useState, useTransition } from 'react'
import { deleteProgram, setActiveProgram } from '@/app/(app)/fitness/programs/actions'
import { Button, Notice } from '@/components/ui/form'

export function ProgramControls({ programId, isActive }: { programId: string; isActive: boolean }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function run(action: () => Promise<{ error: string } | undefined>) {
    startTransition(async () => {
      const result = await action()
      setError(result?.error ?? null)
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {isActive ? (
          <span className="rounded-full bg-sage-100 px-3 py-1.5 text-sm font-medium text-sage-800">
            Your current program
          </span>
        ) : (
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => run(() => setActiveProgram(programId))}
          >
            Make this my current program
          </Button>
        )}
        <span className="flex-1" />
        {confirming ? (
          <span className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            Delete the program? Logged workouts stay in your history.
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => run(() => deleteProgram(programId))}
            >
              Delete
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </span>
        ) : (
          <Button variant="ghost" onClick={() => setConfirming(true)}>
            Delete program
          </Button>
        )}
      </div>
      {error && <Notice>{error}</Notice>}
    </div>
  )
}
