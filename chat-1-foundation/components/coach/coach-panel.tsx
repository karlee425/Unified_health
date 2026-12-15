'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ClipboardPaste, Copy, Download, Share } from 'lucide-react'
import { applyPastedChanges, checkPastedChanges, type Proposal } from '@/app/(app)/coach/actions'
import { Button, Notice, SegmentedControl } from '@/components/ui/form'
import { SUMMARY_RANGES, type SummaryRange } from '@/lib/coach/summary'
import { WEEKDAYS } from '@/lib/fitness/program'

interface CoachPanelProps {
  summaries: Record<SummaryRange, string>
  instructions: string
  exerciseList: string
  hasProgram: boolean
}

const card = 'rounded-3xl border border-stone-200 bg-white p-5 shadow-sm md:p-6'

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      variant="secondary"
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true)
          setTimeout(() => setDone(false), 2000)
        }
      }}
    >
      {done ? <Check className="mr-2 h-4 w-4" aria-hidden /> : <Copy className="mr-2 h-4 w-4" aria-hidden />}
      {done ? 'Copied' : label}
    </Button>
  )
}

export function CoachPanel({ summaries, instructions, exerciseList, hasProgram }: CoachPanelProps) {
  const router = useRouter()
  const [range, setRange] = useState<SummaryRange>(7)
  const [shareNote, setShareNote] = useState<string | null>(null)
  const [pasted, setPasted] = useState('')
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [message, setMessage] = useState<{ tone: 'gentle' | 'info'; text: string } | null>(null)
  const [checking, startChecking] = useTransition()
  const [applying, startApplying] = useTransition()
  const summary = summaries[range]

  async function share() {
    setShareNote(null)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text: summary })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    setShareNote((await copyText(summary)) ? 'Copied. Paste it into a chat in your Claude Project.' : "Couldn't copy here.")
  }

  function check() {
    setMessage(null)
    setProposal(null)
    startChecking(async () => {
      const result = await checkPastedChanges(pasted)
      if ('error' in result) setMessage({ tone: 'gentle', text: result.error })
      else setProposal(result.proposal)
    })
  }

  function apply() {
    if (!proposal) return
    startApplying(async () => {
      const result = await applyPastedChanges(proposal.programId, proposal.changes)
      if ('error' in result) {
        setMessage({ tone: 'gentle', text: result.error })
        return
      }
      setProposal(null)
      setPasted('')
      setMessage({ tone: 'info', text: 'Applied. Your plan is updated.' })
      router.refresh()
    })
  }

  function downloadList() {
    const url = URL.createObjectURL(new Blob([exerciseList], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'unified-wellness-exercises.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <section className={card} aria-labelledby="send-heading">
        <h2 id="send-heading" className="text-base font-semibold text-slate-800">
          1. Send to Claude
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          A summary of your plan, workouts, runs and food. Share it into a chat in your Claude Project and ask how
          your week went.
        </p>
        <div className="mt-4">
          <SegmentedControl
            label="How far back"
            options={SUMMARY_RANGES.map((d) => ({ value: String(d) as `${SummaryRange}`, label: `${d} days` }))}
            value={String(range) as `${SummaryRange}`}
            onChange={(v) => setRange(Number(v) as SummaryRange)}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={share}>
            <Share className="mr-2 h-4 w-4" aria-hidden />
            Share to Claude
          </Button>
          <CopyButton text={summary} label="Copy" />
        </div>
        {shareNote && <p className="mt-2 text-sm text-slate-600">{shareNote}</p>}
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-sage-700">Preview what gets sent</summary>
          <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-2xl bg-stone-50 p-3 text-xs text-slate-700">
            {summary}
          </pre>
        </details>
      </section>

      <section className={card} aria-labelledby="paste-heading">
        <h2 id="paste-heading" className="text-base font-semibold text-slate-800">
          2. Paste from Claude
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          When Claude suggests a plan change, copy its whole reply and paste it here. The app checks every change
          against your plan, and nothing changes until you tap Apply.
        </p>
        {!hasProgram ? (
          <p className="mt-3 text-sm text-slate-600">You need a current program before changes can be applied.</p>
        ) : (
          <>
            <label htmlFor="pasted" className="sr-only">
              Claude’s reply
            </label>
            <textarea
              id="pasted"
              value={pasted}
              onChange={(e) => {
                setPasted(e.target.value)
                setProposal(null)
                setMessage(null)
              }}
              rows={5}
              placeholder="Paste Claude’s reply here"
              className="mt-3 w-full rounded-2xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-slate-800 shadow-sm focus:border-sage-500 focus:outline-none focus:ring-2 focus:ring-sage-200"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={async () => {
                  try {
                    setPasted(await navigator.clipboard.readText())
                    setProposal(null)
                    setMessage(null)
                  } catch {
                    setMessage({ tone: 'gentle', text: 'Tap and hold in the box to paste instead.' })
                  }
                }}
              >
                <ClipboardPaste className="mr-2 h-4 w-4" aria-hidden />
                Paste
              </Button>
              <Button onClick={check} disabled={checking || !pasted.trim()}>
                {checking ? 'Checking…' : 'Check changes'}
              </Button>
            </div>
          </>
        )}

        {proposal && (
          <div className="mt-4 rounded-2xl border border-sage-200 bg-sage-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-sage-700">Changes to approve</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-slate-700">
              {proposal.lines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
            {proposal.times.some((t) => t.before !== t.after) && (
              <p className="mt-2 text-xs text-slate-500">
                {proposal.times
                  .filter((t) => t.before !== t.after)
                  .map((t) => `${WEEKDAYS[t.day_index]}: about ${t.before} → ${t.after} min`)
                  .join(' · ')}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={apply} disabled={applying}>
                {applying ? 'Applying…' : 'Apply changes'}
              </Button>
              <Button variant="secondary" onClick={() => setProposal(null)} disabled={applying}>
                Not now
              </Button>
            </div>
          </div>
        )}
        {message && (
          <div className="mt-4">
            <Notice tone={message.tone}>{message.text}</Notice>
          </div>
        )}
      </section>

      <details className={`${card} group`}>
        <summary className="cursor-pointer list-none text-base font-semibold text-slate-800">
          Set up your Claude Project
          <span className="ml-2 text-sm font-normal text-sage-700 group-open:hidden">Show</span>
        </summary>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm text-slate-700">
          <li>In the Claude app, open Projects and create one called “Unified Wellness Coach”.</li>
          <li>
            Copy these instructions into the project’s instructions.
            <div className="mt-2">
              <CopyButton text={instructions} label="Copy instructions" />
            </div>
          </li>
          <li>
            Add the exercise list as a file in the project, so Claude suggests exercises the app knows.
            <div className="mt-2">
              <Button variant="secondary" onClick={downloadList}>
                <Download className="mr-2 h-4 w-4" aria-hidden />
                Download exercise list
              </Button>
            </div>
          </li>
          <li>Each week, Send to Claude into a new chat in the project and ask how it went.</li>
        </ol>
        <p className="mt-4 text-xs text-slate-500">
          Chats in Claude use your Claude subscription. The app itself never calls Claude, so there’s nothing extra to
          pay.
        </p>
      </details>
    </div>
  )
}
