'use client'

import { useState, useTransition } from 'react'
import { createWeekPlan } from '@/app/(app)/nutrition/week/actions'
import { Button, Notice } from '@/components/ui/form'

export function MakePlanButton({ weekStart, replace = false }: { weekStart: string; replace?: boolean }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <div className="space-y-2">
      <Button
        variant={replace ? 'ghost' : 'primary'}
        disabled={pending}
        onClick={() => {
          if (replace && !window.confirm('Start this week over? Swaps you made will be replaced.')) return
          startTransition(async () => {
            const result = await createWeekPlan(weekStart)
            setError(result?.error ?? null)
          })
        }}
      >
        {pending ? 'Planning…' : replace ? 'Start the week over' : 'Plan my week'}
      </Button>
      {error && <Notice>{error}</Notice>}
    </div>
  )
}
