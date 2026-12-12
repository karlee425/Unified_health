import Link from 'next/link'
import { Leaf } from 'lucide-react'
import { APP_NAME } from '@/lib/constants'
import { NavLinks } from './nav-links'
import { SignOutButton } from './sign-out-button'

export function Sidebar({ displayName, email }: { displayName: string | null; email: string | undefined }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-stone-200 bg-white/70 px-4 py-6 backdrop-blur md:flex">
      <Link href="/dashboard" className="mb-8 flex items-center gap-2.5 px-2">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-sage-100 text-sage-700">
          <Leaf className="h-5 w-5" aria-hidden />
        </span>
        <span className="text-base font-semibold tracking-tight text-slate-800">{APP_NAME}</span>
      </Link>

      <nav aria-label="Main" className="flex-1">
        <NavLinks variant="sidebar" />
      </nav>

      <div className="border-t border-stone-200 pt-4">
        <div className="mb-3 px-3">
          <p className="truncate text-sm font-medium text-slate-700">{displayName ?? 'Your account'}</p>
          {email && <p className="truncate text-xs text-slate-500">{email}</p>}
        </div>
        <SignOutButton variant="full" />
      </div>
    </aside>
  )
}
