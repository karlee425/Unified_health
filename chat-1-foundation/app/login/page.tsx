import type { Metadata } from 'next'
import { Leaf } from 'lucide-react'
import { AuthForm } from '@/components/auth/auth-form'
import { APP_NAME } from '@/lib/constants'
import { safeNextPath } from '@/lib/utils'

export const metadata: Metadata = { title: 'Sign in' }

const NOTICES: Record<string, string> = {
  link_expired:
    "That link didn't work. It may have expired or been opened on a different device. If you've already confirmed your email, just sign in below.",
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; notice?: string }>
}) {
  const { next, notice } = await searchParams

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-sage-50 via-stone-50 to-stone-100 px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sage-100 text-sage-700">
            <Leaf className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-800">{APP_NAME}</span>
        </div>

        <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <AuthForm next={safeNextPath(next)} initialNotice={notice ? NOTICES[notice] : null} />
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Your data stays private to your account.
        </p>
      </div>
    </main>
  )
}
