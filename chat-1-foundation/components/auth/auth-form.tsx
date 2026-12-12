'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button, Notice, TextField } from '@/components/ui/form'

type Mode = 'sign-in' | 'sign-up'

const MIN_PASSWORD_LENGTH = 8

function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message))
    return "That email and password don't quite match. Give it another try?"
  if (/email not confirmed/i.test(message))
    return 'Please confirm your email first. The link is in your inbox.'
  if (/already (been )?registered/i.test(message))
    return 'There is already an account with that email. Try signing in instead.'
  if (/password/i.test(message) && /(least|short|weak)/i.test(message))
    return `Passwords need at least ${MIN_PASSWORD_LENGTH} characters.`
  if (/rate limit|too many/i.test(message))
    return 'That was a lot of attempts in a short time. Take a breather and try again in a minute.'
  return "Something didn't go through. Please try again in a moment."
}

interface Message {
  tone: 'gentle' | 'info'
  text: string
}

export function AuthForm({ next, initialNotice }: { next: string; initialNotice?: string | null }) {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<Message | null>(
    initialNotice ? { tone: 'info', text: initialNotice } : null
  )

  const isSignUp = mode === 'sign-up'

  function switchMode(nextMode: Mode) {
    setMode(nextMode)
    setMessage(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setMessage(null)

    if (isSignUp && password.length < MIN_PASSWORD_LENGTH) {
      setMessage({ tone: 'gentle', text: `Please choose a password with at least ${MIN_PASSWORD_LENGTH} characters.` })
      return
    }

    setBusy(true)
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        })
        if (error) {
          setMessage({ tone: 'gentle', text: friendlyAuthError(error.message) })
          return
        }
        // With email confirmation on, Supabase returns a user with no identities for
        // an address that is already registered (to avoid leaking which emails exist).
        if (data.user && data.user.identities?.length === 0) {
          setMessage({
            tone: 'gentle',
            text: 'There may already be an account with that email. Try signing in instead.',
          })
          return
        }
        if (!data.session) {
          setMessage({
            tone: 'info',
            text: 'Almost there. Check your inbox for a confirmation link, then come back to sign in.',
          })
          return
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) {
          setMessage({ tone: 'gentle', text: friendlyAuthError(error.message) })
          return
        }
      }

      router.replace(next)
      router.refresh()
    } catch {
      setMessage({ tone: 'gentle', text: "We couldn't reach the server. Check your connection and try again." })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-800">
          {isSignUp ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="text-sm text-slate-500">
          {isSignUp
            ? 'A few quick steps and your space is ready.'
            : 'Sign in to pick up where you left off.'}
        </p>
      </div>

      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      <TextField
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />

      <TextField
        label="Password"
        type="password"
        name="password"
        autoComplete={isSignUp ? 'new-password' : 'current-password'}
        hint={isSignUp ? `At least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />

      <Button type="submit" className="w-full" disabled={busy || !email || !password}>
        {busy ? 'One moment…' : isSignUp ? 'Create account' : 'Sign in'}
      </Button>

      <p className="text-center text-sm text-slate-500">
        {isSignUp ? 'Already have an account?' : 'New here?'}{' '}
        <button
          type="button"
          onClick={() => switchMode(isSignUp ? 'sign-in' : 'sign-up')}
          className="font-medium text-sage-700 underline-offset-4 hover:underline focus:outline-none focus-visible:underline"
        >
          {isSignUp ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </form>
  )
}
