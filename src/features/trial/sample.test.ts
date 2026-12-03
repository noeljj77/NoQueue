import { beforeEach, describe, expect, it } from 'vitest'
import { shelfTitles } from '@/features/landing/shelfTitles'
import { importSample, markSampleOffered, sampleOffered, sampleTitles } from './sample'

beforeEach(() => localStorage.clear())

describe('sampleTitles', () => {
  it('are real shelf titles, each once', () => {
    const keys = sampleTitles.map((t) => `tmdb-${t.type}-${t.providerId}`)
    expect(new Set(keys).size).toBe(keys.length)
    for (const key of keys)
      expect(
        shelfTitles.some((s) => s.id === key),
        key,
      ).toBe(true)
  })

  it('show every kind of visibility, and more than one status', () => {
    expect(new Set(sampleTitles.map((t) => t.as.visibility))).toEqual(
      new Set(['private', 'followers', 'public']),
    )
    expect(new Set(sampleTitles.map((t) => t.as.status)).size).toBeGreaterThan(2)
  })

  it('never mark episodes on something not started', () => {
    for (const t of sampleTitles.filter((t) => t.as.status === 'planned'))
      expect(t.as.soFar.type, t.title).toBe('none')
  })
})

describe('sampleOffered', () => {
  it('is remembered per account', () => {
    expect(sampleOffered('a')).toBe(false)
    markSampleOffered('a')
    expect(sampleOffered('a')).toBe(true)
    expect(sampleOffered('b')).toBe(false)
  })
})

describe('importSample', () => {
  it('adds them all, a few at a time, telling after each', async () => {
    let running = 0
    let most = 0
    let told = 0
    const result = await importSample(
      sampleTitles,
      async () => {
        most = Math.max(most, ++running)
        await new Promise((r) => setTimeout(r, 1))
        running--
      },
      () => told++,
      3,
    )
    expect(result).toEqual({ added: sampleTitles.length, failed: [] })
    expect(most).toBe(3)
    expect(told).toBe(sampleTitles.length)
  })

  it('carries on past a failure and names it', async () => {
    const result = await importSample(sampleTitles, async (t) => {
      if (t.title === 'Parasite') throw new Error('down')
    })
    expect(result).toEqual({ added: sampleTitles.length - 1, failed: ['Parasite'] })
  })
})
