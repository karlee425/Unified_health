'use client'

import { useState, useTransition } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteJournal, saveJournal, saveMood } from '@/app/(app)/mind/actions'
import { Button, Notice } from '@/components/ui/form'
import { MOODS, type Mood } from '@/lib/mind/options'
import { cx } from '@/lib/utils'

export interface Entry {
  id: string
  entry: string
  when: string
}

const card = 'rounded-3xl border border-stone-200 bg-white p-5'

export function MindPanel({ mood, entries }: { mood: Mood | null; entries: Entry[] }) {
  const [text, setText] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [pending, start] = useTransition()

  // Chats live in Claude, so these copy an opener to paste into the Coach chat.
  async function talk(mode: 'listen, gentle' | 'feedback, direct') {
    const note = [mode, mood ? `Today I feel: ${mood}.` : null, text.trim() || null].filter(Boolean).join('\n')
    try {
      await navigator.clipboard.writeText(note)
      setMessage('Copied. Paste it into your Coach chat in Claude.')
    } catch {
      setMessage(`Couldn't copy. Start your Coach chat with “${mode}”.`)
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="How are you feeling?">
        {MOODS.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={mood === m.value}
            disabled={pending}
            onClick={() => start(async () => setMessage((await saveMood(m.value))?.error ?? null))}
            className={cx(
              'min-h-11 rounded-xl border text-sm',
              mood === m.value ? 'border-sage-600 bg-sage-600 text-white' : 'border-stone-300 bg-white text-slate-700'
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <section className={card}>
        <label htmlFor="journal" className="block text-base font-semibold text-slate-800">
          Journal
        </label>
        <textarea
          id="journal"
          rows={5}
          maxLength={5000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write as much or as little as you like."
          className="mt-2 w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-base text-slate-800"
        />
        <Button
          className="mt-2"
          disabled={pending || !text.trim()}
          onClick={() =>
            start(async () => {
              const result = await saveJournal(text)
              setMessage(result?.error ?? 'Saved.')
              if (!result) setText('')
            })
          }
        >
          Save
        </Button>
      </section>

      <section className={card}>
        <h2 className="text-base font-semibold text-slate-800">Talk it through</h2>
        <p className="text-sm text-slate-500">Listen reflects back. Feedback helps you problem-solve.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => talk('listen, gentle')}>
            Listen
          </Button>
          <Button variant="secondary" onClick={() => talk('feedback, direct')}>
            Feedback
          </Button>
        </div>
      </section>

      {message && <Notice tone="info">{message}</Notice>}

      {entries.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-800">Recent entries</h2>
          {entries.map((e) => (
            <div key={e.id} className="flex gap-3 rounded-2xl border border-stone-200 bg-white p-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500">{e.when}</p>
                <p className="whitespace-pre-wrap text-sm text-slate-700">{e.entry}</p>
              </div>
              <button
                type="button"
                aria-label={`Delete entry from ${e.when}`}
                disabled={pending}
                onClick={() => {
                  if (window.confirm('Delete this entry for good?'))
                    start(async () => setMessage((await deleteJournal(e.id))?.error ?? null))
                }}
                className="self-start p-1.5 text-slate-500"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ))}
        </section>
      )}

      <p className="text-xs text-slate-500">If you’re struggling or feel unsafe, call or text 988.</p>
    </div>
  )
}
