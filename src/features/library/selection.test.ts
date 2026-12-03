import { describe, expect, it } from 'vitest'
import { changedMessage, groupByVisibility } from './selection'

describe('groupByVisibility', () => {
  it('remembers what each title was, so a change can be undone', () => {
    expect(
      groupByVisibility([
        { id: 'a', visibility: 'private' },
        { id: 'b', visibility: 'public' },
        { id: 'c', visibility: 'private' },
      ]),
    ).toEqual({ private: ['a', 'c'], public: ['b'] })
  })

  it('is empty for nothing', () => {
    expect(groupByVisibility([])).toEqual({})
  })
})

describe('changedMessage', () => {
  it('says how many changed, in words', () => {
    expect(changedMessage(1, 'public')).toBe('1 title is now Public')
    expect(changedMessage(12, 'followers')).toBe('12 titles are now Followers')
  })

  it('says so when nothing needed changing', () => {
    expect(changedMessage(0, 'private')).toBe('Already Private')
  })
})
