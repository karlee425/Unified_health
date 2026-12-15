import { describe, expect, it } from 'vitest'
import { CHANGE_FENCE, parseChangeBlock } from './paste'
import { PROJECT_INSTRUCTIONS } from './project-instructions'

const ok = (text: string) => {
  const r = parseChangeBlock(text)
  if ('error' in r) throw new Error(r.error)
  return r.changes
}

describe('parseChangeBlock', () => {
  it('reads the example in the Project instructions', () => {
    const changes = ok(PROJECT_INSTRUCTIONS)
    expect(changes).toHaveLength(2)
    expect(changes[0]).toMatchObject({ op: 'swap_exercise', day: 1, exercise: 'barbell-back-squat', other: 'leg-press' })
    expect(changes[0].sets).toBeNull()
    expect(changes[1]).toMatchObject({ op: 'set_prescription', sets: 3, rep_min: 8, rep_max: 12 })
  })

  it('gives the Project all three roles and the crisis line', () => {
    for (const part of ['As my nutritionist', 'As my reflection companion', 'listen, gentle', 'Total:', '988']) {
      expect(PROJECT_INSTRUCTIONS).toContain(part)
    }
  })

  it('finds the block inside a full reply and accepts weekday names', () => {
    const reply = `Great week! Let's ease the knees.\n\n\`\`\`${CHANGE_FENCE}\n{"changes":[{"op":"set_run","day":"Sunday","run_kind":"long"},{"op":"move_day","day":"Tue","to_day":"Wednesday"}]}\n\`\`\`\nApprove it in the app.`
    const changes = ok(reply)
    expect(changes[0]).toMatchObject({ op: 'set_run', day: 6, run_kind: 'long' })
    expect(changes[1]).toMatchObject({ op: 'move_day', day: 1, to_day: 2 })
  })

  it('also reads a plain json block or bare JSON', () => {
    expect(ok('```json\n[{"op":"remove_exercise","day":0,"exercise":"plank"}]\n```')).toHaveLength(1)
    expect(ok('Here: {"changes":[{"op":"remove_exercise","day":"0","exercise":"plank"}]} thanks')[0].day).toBe(0)
  })

  it('explains what is wrong', () => {
    const err = (t: string) => {
      const r = parseChangeBlock(t)
      return 'error' in r ? r.error : ''
    }
    expect(err('Sounds good, see you Monday!')).toMatch(/couldn't find a change block/)
    expect(err(`\`\`\`${CHANGE_FENCE}\n{"changes":[{"op":"swap"\n\`\`\``)).toMatch(/cut off or broken/)
    expect(err(`\`\`\`${CHANGE_FENCE}\n{"changes":[]}\n\`\`\``)).toMatch(/no changes/)
    expect(err(`\`\`\`${CHANGE_FENCE}\n{"changes":[{"op":"teleport","day":1}]}\n\`\`\``)).toMatch(/Change 1/)
    expect(err(`\`\`\`${CHANGE_FENCE}\n{"changes":[{"op":"set_run","day":"Funday","run_kind":"easy"}]}\n\`\`\``)).toMatch(/weekday/)
    const many = JSON.stringify({ changes: Array.from({ length: 13 }, () => ({ op: 'remove_exercise', day: 0, exercise: 'x' })) })
    expect(err(many)).toMatch(/13 changes/)
  })
})
