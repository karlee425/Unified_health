'use client'

import { useState, useTransition } from 'react'
import { recalculateTargets } from '@/app/(app)/nutrition/actions'
import { Button, Notice } from '@/components/ui/form'

export function RecalculateButton({ label = 'Recalculate my targets' }: { label?: string }) {
  const [message, setMessage] = useState<{ tone: 'gentle' | 'info'; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <div className="space-y-2">
      <Button
        variant="secondary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await recalculateTargets()
            setMessage(result?.error ? { tone: 'gentle', text: result.error } : { tone: 'info', text: 'Targets updated.' })
          })
        }
      >
        {pending ? 'Calculating…' : label}
      </Button>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </div>
  )
}
