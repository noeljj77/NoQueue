import { describe, expect, it } from 'vitest'
import type { Json } from '@/types/database'
import { contrast, hueOf, readable, strongest, SWATCHES, type Rgb } from './color'
import {
  addShelf,
  addSpines,
  arrange,
  asSeenBy,
  heightFor,
  hiddenFromLink,
  MAX_HEIGHT,
  MAX_SPINES,
  MIN_HEIGHT,
  moveSpine,
  nudge,
  readShowcase,
  removeShelf,
  removeSpine,
  writeShelves,
  type ShelfOf,
  type Spine,
} from './showcase'

const spine = (entry: string, more: Partial<Spine> = {}): Spine => ({
  entry,
  key: `tmdb-movie-${entry}`,
  title: entry.toUpperCase(),
  originalTitle: null,
  language: 'en',
  posterUrl: null,
  color: '#235a8c',
  height: 80,
  lettering: 'both',
  faceOut: false,
  visibility: 'public',
  completed: true,
  ...more,
})
const shelves = (...rows: string[]): ShelfOf[] =>
  rows.map((row, i) => ({ name: `S${i + 1}`, spines: [...row].map((e) => spine(e)) }))
const show = (all: ShelfOf[]) => all.map((s) => s.spines.map((b) => b.entry).join('')).join('|')

describe('moving', () => {
  it('carries a spine along its shelf and between shelves', () => {
    const two = shelves('abcd', 'xy')
    expect(show(moveSpine(two, 'a', 0, 2))).toBe('bcad|xy')
    expect(show(moveSpine(two, 'd', 0, 0))).toBe('dabc|xy')
    expect(show(moveSpine(two, 'b', 1, 1))).toBe('acd|xby')
    expect(show(moveSpine(two, 'b', 1, 99))).toBe('acd|xyb')
  })

  it('leaves everything as it was when there is nowhere to go', () => {
    const two = shelves('ab', 'x')
    expect(moveSpine(two, 'a', 0, 0)).toBe(two)
    expect(moveSpine(two, 'nobody', 0, 0)).toBe(two)
    expect(moveSpine(two, 'a', 7, 0)).toBe(two)
    expect(nudge(two, 'a', -1)).toBe(two)
    expect(nudge(two, 'b', 1)).toBe(two)
    expect(show(nudge(two, 'a', 1))).toBe('ba|x')
  })

  it('refuses a newcomer on a full shelf, but still rearranges it', () => {
    const full: ShelfOf[] = [
      { name: 'Full', spines: Array.from({ length: MAX_SPINES }, (_, i) => spine(`f${i}`)) },
      { name: 'Other', spines: [spine('x')] },
    ]
    expect(moveSpine(full, 'x', 0, 0)).toBe(full)
    expect(moveSpine(full, 'f0', 0, 3)[0]?.spines[3]?.entry).toBe('f0')
  })
})

describe('adding and removing', () => {
  it('fills the chosen shelf, then the others, and never twice', () => {
    const start: ShelfOf[] = [
      { name: 'A', spines: Array.from({ length: MAX_SPINES - 1 }, (_, i) => spine(`f${i}`)) },
      { name: 'B', spines: [] },
    ]
    const next = addSpines(start, 0, [spine('new1'), spine('f3'), spine('new2')])
    expect(next[0]?.spines).toHaveLength(MAX_SPINES)
    expect(next[0]?.spines.at(-1)?.entry).toBe('new1')
    expect(next[1]?.spines.map((s) => s.entry)).toEqual(['new2'])
  })

  it('keeps between one and four shelves', () => {
    let all = shelves('a')
    expect(removeShelf(all, 0)).toBe(all)
    for (let i = 0; i < 6; i++) all = addShelf(all, 'More')
    expect(all).toHaveLength(4)
    expect(show(removeShelf(shelves('a', 'b'), 0))).toBe('b')
    expect(show(removeSpine(shelves('ab', 'c'), 'b'))).toBe('a|c')
  })
})

describe('arranging', () => {
  it('orders each shelf by itself', () => {
    const mixed: ShelfOf[] = [
      {
        name: 'A',
        spines: [
          spine('grey', { color: '#4c443d', language: 'ta', title: 'C' }),
          spine('blue', { color: '#235a8c', language: 'ja', title: 'A' }),
          spine('red', { color: '#7a1f2b', language: 'en', title: 'B' }),
          spine('green', { color: '#4b6b35', language: null, title: 'D' }),
        ],
      },
      { name: 'B', spines: [spine('z'), spine('a')] },
    ]
    expect(arrange(mixed, 'colour')[0]?.spines.map((s) => s.entry)).toEqual([
      'green',
      'blue',
      'red',
      'grey',
    ])
    expect(arrange(mixed, 'language')[0]?.spines.map((s) => s.entry)).toEqual([
      'red',
      'blue',
      'grey',
      'green',
    ])
    expect(
      arrange(mixed, 'title')[0]
        ?.spines.map((s) => s.title)
        .join(''),
    ).toBe('ABCD')
    expect(show(arrange(mixed, 'title')).split('|')[1]).toBe('az')
    expect(mixed[0]?.spines[0]?.entry).toBe('grey')
  })
})

describe('reading and writing', () => {
  it('survives the round trip', () => {
    const before = shelves('ab')
    const json = writeShelves(before) as Json[]
    const back = readShowcase({
      username: 'ora',
      display_name: 'Ora',
      shelves: [
        {
          name: 'S1',
          spines: ((json[0] as { spines: Json[] }).spines ?? []).map((s) => ({
            ...(s as object),
            title: 'T',
            key: 'tmdb-movie-1',
          })),
        },
      ],
    })
    expect(back?.shelves[0]?.spines.map((s) => [s.entry, s.color, s.height])).toEqual([
      ['a', '#235a8c', 80],
      ['b', '#235a8c', 80],
    ])
  })

  it('trusts nothing it is handed', () => {
    for (const bad of [null, 'x', 3, [], {}, { username: 'a' }, { username: 'a', shelves: 'b' }])
      expect(readShowcase(bad as Json)).toBeNull()
    const odd = readShowcase({
      username: 'a',
      shelves: [
        null,
        {
          name: 'S',
          spines: [
            { title: 'No key' },
            null,
            {
              title: 'T',
              key: 'k',
              color: 'url(javascript:alert(1))',
              height: 9999,
              lettering: 'loud',
            },
          ],
        },
      ],
    })
    expect(odd?.shelves).toHaveLength(1)
    expect(odd?.shelves[0]?.spines).toMatchObject([
      { color: '#3a2f26', height: MAX_HEIGHT, lettering: 'both', faceOut: false },
    ])
  })

  it('gives an unnamed shelf a name', () => {
    expect(writeShelves([{ name: '  ', spines: [] }])).toEqual([{ name: 'Shelf', spines: [] }])
  })
})

describe('who sees what', () => {
  const mixed: ShelfOf[] = [
    {
      name: 'A',
      spines: [
        spine('p', { visibility: 'private' }),
        spine('f', { visibility: 'followers' }),
        spine('o'),
        spine('u', { completed: false }),
      ],
    },
    { name: 'B', spines: [spine('q', { visibility: 'private' })] },
  ]
  const showcase = { username: 'a', displayName: 'A', shelves: mixed }

  it('lists what the link would not show', () => {
    expect(hiddenFromLink(mixed).map((s) => s.entry)).toEqual(['p', 'f', 'q'])
  })

  it('previews as a follower and as anyone else, without empty shelves', () => {
    expect(show(asSeenBy(showcase, 'follower')?.shelves ?? [])).toBe('fo')
    expect(show(asSeenBy(showcase, 'visitor')?.shelves ?? [])).toBe('o')
    expect(asSeenBy({ ...showcase, shelves: mixed.slice(1) }, 'visitor')).toBeNull()
  })
})

describe('colours', () => {
  it('always leave the lettering readable', () => {
    for (const { name, color } of SWATCHES) expect(contrast(color), name).toBeGreaterThan(4.5)
    const tests: Rgb[] = [
      [255, 255, 255],
      [255, 240, 0],
      [0, 255, 255],
      [0, 0, 0],
      [200, 30, 30],
    ]
    for (const c of tests) expect(contrast(readable(c))).toBeGreaterThan(4.5)
    expect(readable([255, 255, 255])).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('finds the colour that stands out, not the most common', () => {
    const grey = Array.from({ length: 60 }, () => [120, 118, 121, 255]).flat()
    const red = Array.from({ length: 20 }, () => [210, 30, 40, 255]).flat()
    const [r, g, b] = strongest([...grey, ...red])
    expect(r).toBeGreaterThan(180)
    expect(Math.max(g, b)).toBeLessThan(80)
    expect(strongest([])).toHaveLength(3)
    expect(hueOf('#777777')).toBeGreaterThan(360)
  })

  it('gives every title a sensible height, the same each time', () => {
    for (const id of ['a', 'b', 'tmdb-movie-1', 'മലയാളം']) {
      expect(heightFor(id)).toBe(heightFor(id))
      expect(heightFor(id)).toBeGreaterThanOrEqual(MIN_HEIGHT)
      expect(heightFor(id)).toBeLessThanOrEqual(MAX_HEIGHT)
    }
  })
})
