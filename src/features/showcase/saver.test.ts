import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Saver } from './saver'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('Saver', () => {
  it('saves once, a moment after the last change', async () => {
    const save = vi.fn(() => Promise.resolve())
    const statuses: string[] = []
    const saver = new Saver<string>(save, (s) => statuses.push(s), 500)
    saver.change('a')
    await vi.advanceTimersByTimeAsync(400)
    saver.change('b')
    await vi.advanceTimersByTimeAsync(499)
    expect(save).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(save.mock.calls).toEqual([['b']])
    expect(statuses.at(-1)).toBe('saved')
  })

  it('never runs two at once, and ends on the newest', async () => {
    let release: () => void = () => undefined
    const seen: string[] = []
    let running = 0
    const saver = new Saver<string>(
      async (v) => {
        expect(++running).toBe(1)
        seen.push(v)
        await new Promise<void>((r) => (release = r))
        running--
      },
      () => undefined,
      10,
    )
    saver.change('a')
    await vi.advanceTimersByTimeAsync(10)
    saver.change('b')
    saver.change('c')
    const done = saver.flush()
    release()
    await vi.advanceTimersByTimeAsync(0)
    release()
    await done
    expect(seen).toEqual(['a', 'c'])
  })

  it('says when it failed, and tries again when asked', async () => {
    const save = vi.fn<(v: string) => Promise<void>>().mockRejectedValueOnce(new Error('offline'))
    save.mockResolvedValue(undefined)
    const statuses: string[] = []
    const saver = new Saver<string>(save, (s) => statuses.push(s), 10)
    saver.change('a')
    await saver.flush()
    expect(statuses.at(-1)).toBe('failed')
    saver.retry()
    await saver.flush()
    expect(statuses.at(-1)).toBe('saved')
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('has nothing to do when nothing changed', async () => {
    const save = vi.fn(() => Promise.resolve())
    await new Saver<string>(save, () => undefined, 10).flush()
    expect(save).not.toHaveBeenCalled()
  })
})
