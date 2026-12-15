'use client'

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Send } from 'lucide-react'
import { applyTrainerProposal, askTrainer, type Proposal } from '@/app/(app)/fitness/trainer/chat/actions'
import { Button, Notice } from '@/components/ui/form'
import { WEEKDAYS } from '@/lib/fitness/program'
import { cx } from '@/lib/utils'

interface Message {
  id: string
  role: 'user' | 'assistant'
  text: string
  note?: string
  proposal?: Proposal | null
  status?: 'pending' | 'applied' | 'dismissed'
}

const STORAGE_KEY = 'trainer-chat:v1'
const MAX_CHARS = 1500

const STARTERS = [
  'Why are some exercises in supersets?',
  'Can you make my sessions a bit shorter?',
  'Swap an exercise that bothers my knees for something gentler',
  'Move my long run to Sunday',
]

function load(): Message[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    const list = raw ? (JSON.parse(raw) as Message[]) : []
    return Array.isArray(list) ? list.slice(-40) : []
  } catch {
    return []
  }
}

export function TrainerChat() {
  const router = useRouter()
  const [messages, setMessages] = useState<Message[]>([])
  const [loaded, setLoaded] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [thinking, startThinking] = useTransition()
  const [applying, startApplying] = useTransition()
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // sessionStorage only exists in the browser, so the saved chat loads after the first render.
    setMessages(load())
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)))
    } catch {
      /* storage full or blocked: the chat still works for this visit */
    }
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages, loaded])

  function send(text: string) {
    const clean = text.trim()
    if (!clean || thinking) return
    if (clean.length > MAX_CHARS) return setError(`Keep messages under ${MAX_CHARS} characters.`)
    setError(null)

    // An unanswered suggestion is set aside when the conversation moves on.
    const earlier = messages.map((m) => (m.status === 'pending' ? { ...m, status: 'dismissed' as const } : m))
    const next: Message[] = [...earlier, { id: crypto.randomUUID(), role: 'user', text: clean }]
    setMessages(next)
    setDraft('')

    startThinking(async () => {
      const history = next.map((m) => ({
        role: m.role,
        // The model sees what happened to its earlier suggestions.
        text:
          m.role === 'assistant' && m.proposal
            ? `${m.text}\n(Proposed: ${m.proposal.lines.join('; ')}. ${m.status === 'applied' ? 'They approved it and it was applied.' : 'They did not apply it.'})`
            : m.text,
      }))
      const result = await askTrainer(history)
      if ('error' in result) {
        setError(result.error)
        return
      }
      setMessages((list) => [
        ...list,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          text: result.reply,
          note: result.note,
          proposal: result.proposal,
          status: result.proposal ? 'pending' : undefined,
        },
      ])
    })
  }

  function setStatus(id: string, status: Message['status']) {
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, status } : m)))
  }

  function approve(message: Message) {
    if (!message.proposal || applying) return
    setError(null)
    startApplying(async () => {
      const result = await applyTrainerProposal(message.proposal!.programId, message.proposal!.changes)
      if ('error' in result) {
        setError(result.error)
        return
      }
      setStatus(message.id, 'applied')
      router.refresh()
    })
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    send(draft)
  }

  return (
    <div className="space-y-4">
      {loaded && messages.length === 0 && (
        <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-700">
            Ask about your plan, or ask for a change. I&apos;ll suggest it, and nothing changes until you approve it.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {STARTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-stone-50"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      <ol className="space-y-3" aria-live="polite">
        {messages.map((m) => (
          <li key={m.id} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div
              className={cx(
                'max-w-[85%] rounded-3xl px-4 py-3 text-sm leading-relaxed',
                m.role === 'user'
                  ? 'bg-sage-600 text-white'
                  : 'border border-stone-200 bg-white text-slate-800 shadow-sm'
              )}
            >
              <p className="whitespace-pre-wrap">{m.text}</p>
              {m.note && <p className="mt-2 text-xs text-amber-800">{m.note}</p>}
              {m.proposal && (
                <div className="mt-3 rounded-2xl border border-sage-200 bg-sage-50 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-sage-700">Suggested changes</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                    {m.proposal.lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                  {m.proposal.times.some((t) => t.before !== t.after) && (
                    <p className="mt-2 text-xs text-slate-500">
                      {m.proposal.times
                        .filter((t) => t.before !== t.after)
                        .map((t) => `${WEEKDAYS[t.day_index]}: about ${t.before} → ${t.after} min`)
                        .join(' · ')}
                    </p>
                  )}
                  {m.status === 'pending' && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button onClick={() => approve(m)} disabled={applying} className="px-4 py-2">
                        {applying ? 'Applying…' : 'Apply changes'}
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => setStatus(m.id, 'dismissed')}
                        disabled={applying}
                        className="px-4 py-2"
                      >
                        Not now
                      </Button>
                    </div>
                  )}
                  {m.status === 'applied' && (
                    <p className="mt-2 text-sm font-medium text-sage-800">Applied. Your plan is updated.</p>
                  )}
                  {m.status === 'dismissed' && <p className="mt-2 text-sm text-slate-500">Not applied.</p>}
                </div>
              )}
            </div>
          </li>
        ))}
        {thinking && (
          <li className="flex justify-start">
            <div className="rounded-3xl border border-stone-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
              Thinking…
            </div>
          </li>
        )}
      </ol>
      <div ref={endRef} />

      {error && <Notice>{error}</Notice>}

      <form onSubmit={submit} className="flex items-end gap-2">
        <label className="sr-only" htmlFor="trainer-message">
          Message your trainer
        </label>
        <textarea
          id="trainer-message"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send(draft)
            }
          }}
          rows={2}
          maxLength={MAX_CHARS}
          placeholder="Ask your trainer…"
          className="min-h-[3rem] flex-1 resize-none rounded-2xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 shadow-sm focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
        />
        <Button type="submit" disabled={thinking || !draft.trim()} aria-label="Send" className="h-12 px-4">
          <Send className="h-4 w-4" aria-hidden />
        </Button>
      </form>
      {messages.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setMessages([])
            setError(null)
          }}
          className="text-xs text-slate-500 underline"
        >
          Start a new conversation
        </button>
      )}
    </div>
  )
}
