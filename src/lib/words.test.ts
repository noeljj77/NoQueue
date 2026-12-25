import { describe, expect, it } from 'vitest'
import { cleanName } from './names'
import { problem } from './problem'

describe('problem', () => {
  it('reads errors that are plain objects, as the database sends them', () => {
    expect(problem({ code: '54000', message: 'too many episodes at once' })).toBe(
      'too many episodes at once',
    )
    expect(problem(new Error('It broke'))).toBe('It broke')
  })
  it('says the same about a lost connection in every browser', () => {
    for (const message of [
      'TypeError: Failed to fetch',
      'Load failed',
      'NetworkError when attempting to fetch resource.',
    ])
      expect(problem({ message })).toBe('No connection. Check it and try again.')
  })
  it('never shows an object as text', () => {
    for (const odd of [{}, null, undefined, { message: '' }])
      expect(problem(odd)).toBe('Something went wrong. Try again.')
  })
})

describe('cleanName', () => {
  it('is empty when nothing can be seen', () => {
    for (const blank of ['', '   ', '\u200B', '\u200B \u2060', '\u3164', '\u2800', '\uFEFF'])
      expect(cleanName(blank)).toBe('')
  })
  it('drops marks that turn the text around', () => {
    expect(cleanName('abc\u202Egnp')).toBe('abcgnp')
  })
  it('keeps names in any script, joiners and emoji included', () => {
    for (const name of ['പ്രേമം', 'അവൻ\u200Dറ', '七人の侍', 'שלום', '👨\u200D👩\u200D👧', '…', '7'])
      expect(cleanName(` ${name} `)).toBe(name)
  })
})
