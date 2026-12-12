import { describe, expect, it } from 'vitest'
import { filterExercises } from './search'
import type { Exercise } from './types'

const make = (over: Partial<Exercise>): Exercise => ({
  id: over.slug ?? 'x',
  slug: 'x',
  name: 'X',
  primary_muscle_group: 'glutes',
  secondary_muscle_groups: [],
  movement_pattern: 'hip_thrust',
  equipment_required: 'barbell',
  aliases: [],
  biomechanical_notes: null,
  is_custom: false,
  ...over,
})

const library = [
  make({ slug: 'barbell-hip-thrust', name: 'Barbell Hip Thrust', aliases: ['hip thrust'] }),
  make({
    slug: 'barbell-romanian-deadlift',
    name: 'Barbell Romanian Deadlift',
    primary_muscle_group: 'hamstrings',
    movement_pattern: 'hinge',
    aliases: ['rdl'],
  }),
  make({
    slug: 'dumbbell-romanian-deadlift',
    name: 'Dumbbell Romanian Deadlift',
    primary_muscle_group: 'hamstrings',
    movement_pattern: 'hinge',
    equipment_required: 'dumbbell',
    aliases: ['db rdl'],
  }),
  make({
    slug: 'lat-pulldown',
    name: 'Lat Pulldown',
    primary_muscle_group: 'lats',
    movement_pattern: 'vertical_pull',
    equipment_required: 'cable',
  }),
]

const slugs = (xs: Exercise[]) => xs.map((x) => x.slug)

describe('filterExercises', () => {
  it('returns everything with no filter', () => {
    expect(filterExercises(library, {})).toHaveLength(4)
  })

  it('matches aliases, case and punctuation insensitive', () => {
    expect(slugs(filterExercises(library, { query: 'RDL' }))).toEqual([
      'barbell-romanian-deadlift',
      'dumbbell-romanian-deadlift',
    ])
    expect(slugs(filterExercises(library, { query: 'hip-thrust' }))).toEqual(['barbell-hip-thrust'])
  })

  it('needs every query word to match', () => {
    expect(slugs(filterExercises(library, { query: 'dumbbell romanian' }))).toEqual([
      'dumbbell-romanian-deadlift',
    ])
  })

  it('filters by primary muscle and equipment together', () => {
    expect(
      slugs(filterExercises(library, { muscles: ['hamstrings'], equipment: ['dumbbell', 'cable'] })),
    ).toEqual(['dumbbell-romanian-deadlift'])
  })

  it('treats empty filter arrays as no filter', () => {
    expect(filterExercises(library, { muscles: [], equipment: [] })).toHaveLength(4)
  })
})
