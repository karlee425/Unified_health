import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, MessageCircle } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { NAV_ITEMS } from '@/components/nav/nav-items'
import { getCurrentProfile, getCurrentUser } from '@/lib/data/session'

export const metadata: Metadata = { title: 'Dashboard' }

const MODULE_BLURBS: Record<string, string> = {
  '/fitness': 'Programs, live logging and smart swaps.',
  '/nutrition': 'Low-friction logging and gentle guidance.',
  '/mind': 'A quiet space to journal and reflect.',
  '/wearables': 'Recovery, sleep and strain in one view.',
}

export default async function DashboardPage() {
  const user = await getCurrentUser()
  const profile = user ? await getCurrentProfile(user.id) : null
  const firstName = profile?.full_name?.trim().split(/\s+/)[0]

  return (
    <>
      <PageHeader
        title={firstName ? `Welcome, ${firstName}` : 'Welcome'}
        subtitle="Everything in one calm place. Start wherever feels right today."
      />

      <section className="mb-6 rounded-3xl border border-sage-200 bg-sage-50 p-6 md:p-8">
        <h2 className="text-base font-semibold text-sage-900">Your daily briefing</h2>
        <p className="mt-1 text-sm text-sage-800">
          Once a wearable is connected, a short summary of your recovery, training and nutrition will show up here each morning.
        </p>
      </section>

      <Link
        href="/coach"
        className="group mb-6 flex items-center gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-sage-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-300"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sage-100 text-sage-700">
          <MessageCircle className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-800">Coach</span>
          <span className="mt-0.5 block text-sm text-slate-500">
            Send your week to your trainer and nutritionist in Claude, and bring their changes back.
          </span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-stone-400 transition group-hover:text-sage-600" aria-hidden />
      </Link>

      <div className="grid gap-4 sm:grid-cols-2">
        {NAV_ITEMS.filter((item) => item.href !== '/dashboard').map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-start gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-sage-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-300"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-stone-100 text-slate-600 transition group-hover:bg-sage-100 group-hover:text-sage-700">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-800">{label}</span>
              <span className="mt-0.5 block text-sm text-slate-500">{MODULE_BLURBS[href]}</span>
            </span>
            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-stone-400 transition group-hover:text-sage-600" aria-hidden />
          </Link>
        ))}
      </div>
    </>
  )
}
