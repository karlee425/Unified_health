import { z } from 'zod'
import { WEEKDAYS } from '@/lib/fitness/program'
import { PLANNED_RUN_KINDS } from '@/lib/fitness/runs'
import { CHANGE_OPS, MAX_CHANGES, type Change } from '@/lib/trainer/edits'

/**
 * "Paste from Claude": reads the change block Claude writes in the person's
 * Claude Project. It is forgiving about form (missing fields, weekday names
 * instead of numbers, extra text around the block) and strict about content:
 * applyChanges in lib/trainer/edits.ts checks every change against the plan
 * before anything is shown for approval. Pure, so it can be tested.
 */

/** The fence label the Project instructions ask Claude to use. */
export const CHANGE_FENCE = 'unified-health'

/** A weekday as 0-6, "3", "Thursday" or "Thu". */
const dayValue = z.unknown().transform((v, ctx) => {
  if (typeof v === 'number') return v
  const s = typeof v === 'string' ? v.trim() : ''
  if (s !== '' && Number.isInteger(Number(s))) return Number(s)
  const i = s.length >= 3 ? WEEKDAYS.findIndex((w) => w.toLowerCase().startsWith(s.toLowerCase().slice(0, 3))) : -1
  if (i < 0) {
    ctx.addIssue({ code: 'custom', message: `"${String(v)}" isn't a weekday` })
    return z.NEVER
  }
  return i
})

const optionalNumber = z.number().nullable().optional()
const optionalText = z.string().trim().min(1).nullable().optional()

const looseChange = z.object({
  op: z.enum(CHANGE_OPS),
  day: dayValue,
  exercise: optionalText,
  other: optionalText,
  to_day: z.union([z.null(), dayValue]).optional(),
  sets: optionalNumber,
  rep_min: optionalNumber,
  rep_max: optionalNumber,
  rir: optionalNumber,
  rest_sec: optionalNumber,
  run_kind: z.enum([...PLANNED_RUN_KINDS, 'none']).nullable().optional(),
})

/** Finds the JSON: the fenced block first, then the first object or array that mentions "changes" or "op". */
function extractJson(text: string): string | null {
  const fenced = new RegExp('```\\s*' + CHANGE_FENCE + '\\s*\\n([\\s\\S]*?)```', 'i').exec(text)
  if (fenced) return fenced[1]
  const anyFence = /```(?:json)?\s*\n([\s\S]*?)```/i.exec(text)
  if (anyFence && /"op"\s*:/.test(anyFence[1])) return anyFence[1]
  const start = text.search(/[[{]\s*"(changes|op)"|\[\s*\{\s*"op"/)
  if (start < 0) return null
  const open = text[start]
  const close = open === '{' ? '}' : ']'
  let depth = 0
  for (let i = start; i < text.length; i++) {
    if (text[i] === open) depth++
    else if (text[i] === close && --depth === 0) return text.slice(start, i + 1)
  }
  return null
}

export function parseChangeBlock(text: string): { changes: Change[] } | { error: string } {
  if (text.length > 50_000) return { error: 'That is a lot of text. Paste just the change block from Claude.' }
  const raw = extractJson(text)
  if (!raw) {
    return {
      error: `I couldn't find a change block. In Claude, ask it to "write that as a ${CHANGE_FENCE} change block", then copy its whole reply.`,
    }
  }

  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return { error: 'The change block looks cut off or broken. Copy Claude’s whole reply again.' }
  }
  const list = Array.isArray(data) ? data : (data as { changes?: unknown })?.changes
  if (!Array.isArray(list) || list.length === 0) return { error: 'The change block has no changes in it.' }
  if (list.length > MAX_CHANGES) return { error: `That's ${list.length} changes. Ask Claude for ${MAX_CHANGES} or fewer at a time.` }

  const changes: Change[] = []
  for (const [i, item] of list.entries()) {
    const parsed = looseChange.safeParse(item)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return { error: `Change ${i + 1} couldn't be read (${issue?.path.join('.') || 'format'}: ${issue?.message}).` }
    }
    const c = parsed.data
    changes.push({
      op: c.op,
      day: c.day,
      exercise: c.exercise ?? null,
      other: c.other ?? null,
      to_day: c.to_day ?? null,
      sets: c.sets ?? null,
      rep_min: c.rep_min ?? null,
      rep_max: c.rep_max ?? null,
      rir: c.rir ?? null,
      rest_sec: c.rest_sec ?? null,
      run_kind: c.run_kind ?? null,
    })
  }
  return { changes }
}
