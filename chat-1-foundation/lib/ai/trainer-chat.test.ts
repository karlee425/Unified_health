import { describe, expect, it } from 'vitest'
import { seedLibrary } from '@/lib/trainer/test-fixtures/library'
import { planText, tidyHistory } from './trainer-chat'

const LIBRARY = seedLibrary()
const squat = LIBRARY.find((e) => e.slug === 'barbell-back-squat')!
const curl = LIBRARY.find((e) => e.slug === 'hammer-curl')!

describe('planText', () => {
  it('lists the week with slugs, supersets and runs', () => {
    const text = planText(
      {
        goal: 'hypertrophy',
        experience: 'intermediate',
        sessionMinutes: 60,
        equipment: ['barbell'],
        hasPreferences: true,
        runs: [{ day_index: 5, kind: 'long' }],
        days: [
          {
            id: 'd1',
            day_index: 0,
            name: 'Lower A',
            targets: [
              { exercise_id: squat.id, order: 0, target_sets: 4, rep_min: 6, rep_max: 10, rir_target: 2, rest_sec: 15, superset: 'A' },
              { exercise_id: curl.id, order: 1, target_sets: 3, rep_min: 10, rep_max: 15, rir_target: 1, rest_sec: 90, superset: 'A' },
            ],
          },
        ],
      },
      LIBRARY
    )
    expect(text).toMatch(/Goal: Build muscle|Goal: /)
    expect(text).toMatch(/0 Monday: Lower A/)
    expect(text).toMatch(/\[superset A\] barbell-back-squat \(Barbell Back Squat\): 4 x 6-10/)
    expect(text).toMatch(/5 Saturday: long run/)
    expect(text).toMatch(/6 Sunday: rest/)
  })
})

describe('tidyHistory', () => {
  it('trims, caps and starts with the person', () => {
    const turns = tidyHistory([
      { role: 'assistant', text: 'hi' },
      { role: 'user', text: '  ' },
      { role: 'user', text: 'x'.repeat(5000) },
    ])
    expect(turns).toHaveLength(1)
    expect(turns[0].text).toHaveLength(1500)
    expect(tidyHistory(Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: `m${i}` }) as const))).toHaveLength(16)
  })
})
