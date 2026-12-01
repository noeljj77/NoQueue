import { beforeEach, describe, expect, it } from 'vitest'
import { importPicks, loadPicks, savePicks } from './picks'
import { shelfLanguages, shelfTitles } from './shelfTitles'

const [a, b, c] = shelfTitles.map((t) => t.id) as [string, string, string]
const ids = () => loadPicks().map((t) => t.id)

/** WCAG contrast of the spine lettering (#fffaf0) on a colour. */
function contrast(hex: string) {
  const light = (h: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(h.slice(i, i + 2), 16) / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  return (light('#fffaf0') + 0.05) / (light(hex) + 0.05)
}

beforeEach(() => localStorage.clear())

describe('shelfTitles', () => {
  it('lists each title once, readable, with every language button leading somewhere', () => {
    expect(new Set(shelfTitles.map((t) => t.id)).size).toBe(shelfTitles.length)
    for (const t of shelfTitles) {
      expect(t.id).toBe(`tmdb-${t.type}-${t.providerId}`)
      expect(contrast(t.color), t.title).toBeGreaterThan(4.5)
    }
    for (const { code } of shelfLanguages)
      expect(shelfTitles.filter((t) => t.language === code).length).toBeGreaterThan(1)
  })
})

describe('picks', () => {
  it('ignores anything that is not on the shelf, or not a list at all', () => {
    savePicks([a, 'tmdb-movie-1', b])
    expect(ids()).toEqual([a, b])
    for (const bad of ['{', '"x"', 'null', '{"length":1}']) {
      localStorage.setItem('noqueue-picks', bad)
      expect(ids()).toEqual([])
    }
  })

  it('adds each, forgets what was added or already there, and keeps what failed', async () => {
    savePicks([a, b, c])
    const result = await importPicks(async ({ id }) => {
      if (id === b) throw new Error('offline')
      return id === a ? 'added' : 'already there'
    })
    expect(result.added).toEqual([shelfTitles[0]?.title])
    expect(result.failed).toEqual([shelfTitles[1]?.title])
    expect(ids()).toEqual([b])
  })
})
