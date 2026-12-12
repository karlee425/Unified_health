'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cx } from '@/lib/utils'
import { NAV_ITEMS } from './nav-items'

export function NavLinks({ variant }: { variant: 'sidebar' | 'tabs' }) {
  const pathname = usePathname()

  return (
    <ul className={variant === 'sidebar' ? 'space-y-1' : 'grid grid-cols-5'}>
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`)

        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-300',
                variant === 'sidebar'
                  ? 'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium'
                  : 'flex flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium',
                active
                  ? 'bg-sage-100 text-sage-800'
                  : 'text-slate-600 hover:bg-stone-100 hover:text-slate-800'
              )}
            >
              <Icon className={variant === 'sidebar' ? 'h-5 w-5' : 'h-[22px] w-[22px]'} aria-hidden />
              <span>{label}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
