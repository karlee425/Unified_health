'use client'

import { useState, useTransition } from 'react'
import { startSession } from '@/app/(app)/fitness/session/actions'
import { Button, Notice } from '@/components/ui/form'

export function StartWorkoutButton({
  programWorkoutId,
  label = 'Start',
  variant = 'primary',
}: {
  programWorkoutId: string | null
  label?: string
  variant?: 'primary' | 'secondary'
}) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  return (
    <span className="inline-flex flex-col gap-2">
      <Button
        variant={variant}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await startSession(programWorkoutId)
            if (res?.error) setError(res.error)
          })
        }
      >
        {pending ? 'Starting…' : label}
      </Button>
      {error && <Notice>{error}</Notice>}
    </span>
  )
}
