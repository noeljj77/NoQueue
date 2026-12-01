import { beforeEach, describe, expect, it } from 'vitest'
import { forgetReturn, isAppPath, rememberReturn, returnPath } from '@/features/auth/returnTo'
import { inCommon } from '@/features/social/inCommon'
import { pageName } from '@/lib/reportErrors'
import { suggestUsername, tidyUsername, usernameProblem } from './username'

describe('usernames', () => {
  it('accepts what the database accepts', () => {
    for (const good of ['abc', 'film.fan', 'a_b', '007', 'x'.repeat(24)])
      expect(usernameProblem(good), good).toBeNull()
    for (const bad of ['', 'ab', 'x'.repeat(25), 'a b c', 'é́clair', '.abc', 'abc_', 'a-b-c'])
      expect(usernameProblem(bad), bad).not.toBeNull()
    expect(tidyUsername('  Film.Fan ')).toBe('film.fan')
  })

  it('suggests a first name, and nothing when there is none to use', () => {
    expect(suggestUsername('Noël Jacob')).toBe('noel')
    expect(suggestUsername('Jo')).toBe('')
    expect(suggestUsername('ജോൺ')).toBe('')
    expect(suggestUsername('')).toBe('')
  })
})

describe('coming back after signing in', () => {
  beforeEach(() => sessionStorage.clear())

  it('remembers pages of this app, and only those', () => {
    rememberReturn('/profile/maya')
    expect(returnPath()).toBe('/profile/maya')
    forgetReturn()
    expect(returnPath()).toBe('/app')
    for (const bad of [
      '//evil.example',
      '/\\evil.example',
      'https://evil.example',
      'javascript:x',
      '',
    ])
      expect(isAppPath(bad), bad).toBe(false)
    sessionStorage.setItem('noqueue-return', '//evil.example')
    expect(returnPath()).toBe('/app')
  })
})

describe('error reports', () => {
  it('leave out whose page it was', () => {
    expect(pageName('/profile/maya')).toBe('/profile/…')
    expect(pageName('/s/maya')).toBe('/s/…')
    expect(pageName('/title/tmdb-movie-1')).toBe('/title/…')
    expect(pageName('/library')).toBe('/library')
  })
})

describe('inCommon', () => {
  const media = (id: string) => ({ media: { id, title: id } as never })
  it('counts what both have finished', () => {
    expect(
      inCommon(
        [
          { ...media('a'), status: 'completed' },
          { ...media('b'), status: 'watching' },
          { ...media('c'), status: 'completed' },
        ],
        [
          { ...media('a'), status: 'completed' },
          { ...media('b'), status: 'completed' },
          { ...media('c'), status: 'planned' },
        ],
      ).map((m) => m.id),
    ).toEqual(['a'])
  })
})
