'use client'

import { LogOut } from 'lucide-react'
import { useFormStatus } from 'react-dom'
import { signOut } from '@/app/(app)/actions'
import { cx } from '@/lib/utils'

function SubmitButton({ variant }: { variant: 'full' | 'icon' }) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={variant === 'icon' ? 'Sign out' : undefined}
      className={cx(
        'inline-flex items-center gap-3 text-sm font-medium text-slate-600 transition hover:bg-stone-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-300 disabled:opacity-60',
        variant === 'full' ? 'w-full rounded-xl px-3 py-2.5' : 'rounded-xl p-2'
      )}
    >
      <LogOut className="h-5 w-5" aria-hidden />
      {variant === 'full' && <span>{pending ? 'Signing out…' : 'Sign out'}</span>}
    </button>
  )
}

export function SignOutButton({ variant = 'full' }: { variant?: 'full' | 'icon' }) {
  return (
    <form action={signOut}>
      <SubmitButton variant={variant} />
    </form>
  )
}
