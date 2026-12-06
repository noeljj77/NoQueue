import { describe, expect, it } from 'vitest'
import { statusSuggestion } from './suggest'

describe('status suggestions after logging watches', () => {
  it('offers Completed once every known episode is watched', () => {
    expect(statusSuggestion('watching', 'series', 12, 12)).toBe('completed')
    expect(statusSuggestion('completed', 'series', 12, 12)).toBeNull()
  })

  it('never offers Completed when the total is unknown', () => {
    expect(statusSuggestion('watching', 'series', 500, null)).toBeNull()
  })

  it('offers Watching from the watchlist or On hold, and leaves Dropped alone', () => {
    expect(statusSuggestion('planned', 'series', 1, 12)).toBe('watching')
    expect(statusSuggestion('on_hold', 'series', 3, null)).toBe('watching')
    expect(statusSuggestion('dropped', 'series', 3, 12)).toBeNull()
  })

  it('offers Completed for a film watch unless it already is', () => {
    expect(statusSuggestion('planned', 'movie', 0, null)).toBe('completed')
    expect(statusSuggestion('completed', 'movie', 0, null)).toBeNull()
  })
})
