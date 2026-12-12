import Link from 'next/link'
import { Leaf } from 'lucide-react'
import { APP_NAME } from '@/lib/constants'
import { SignOutButton } from './sign-out-button'

export function MobileHeader() {
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-stone-50/90 px-5 py-2.5 backdrop-blur md:hidden">
      <Link href="/dashboard" className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-sage-100 text-sage-700">
          <Leaf className="h-4 w-4" aria-hidden />
        </span>
        <span className="text-sm font-semibold tracking-tight text-slate-800">{APP_NAME}</span>
      </Link>
      <SignOutButton variant="icon" />
    </header>
  )
}
