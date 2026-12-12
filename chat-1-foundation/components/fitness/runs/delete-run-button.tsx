'use client'

import { useTransition } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteRun } from '@/app/(app)/fitness/runs/actions'

export function DeleteRunButton({ runId }: { runId: string }) {
  const [pending, startTransition] = useTransition()
  return (
    <button
      type="button"
      aria-label="Delete this run"
      disabled={pending}
      onClick={() => {
        if (window.confirm('Delete this run?')) startTransition(async () => void (await deleteRun(runId)))
      }}
      className="rounded-full p-2 text-slate-400 hover:bg-stone-100 hover:text-slate-600 disabled:opacity-40"
    >
      <Trash2 className="h-4 w-4" aria-hidden />
    </button>
  )
}
