import { describe, expect, it } from 'vitest'
import type { MediaSummary } from '@/types/media'
import { asSeenBy, reaches, type ProfileContent, type ProfileEntry } from './audience'
import { buildShelf } from './shelf'
import { moveItem, readLayout, SECTION_IDS, writeLayout } from './layout'

const media = (id: string): MediaSummary => ({ id, title: id, kind: 'movie', category: 'general' })

const entry = (id: string, visibility: ProfileEntry['visibility']): ProfileEntry => ({
  id,
  mediaItemId: `m-${id}`,
  media: media(id),
  status: 'completed',
  isFavorite: true,
  visibility,
  season: null,
  episode: null,
})

const content: ProfileContent = {
  entries: [entry('priv', 'private'), entry('fol', 'followers'), entry('pub', 'public')],
  favorites: ['priv', 'pub', 'fol'],
  collections: [
    {
      id: 'c-pub',
      name: 'Open',
      description: null,
      emoji: null,
      visibility: 'public',
      position: 1,
      coverMediaItemId: null,
      items: [
        { mediaItemId: 'm-priv', position: 1, media: media('priv') },
        { mediaItemId: 'm-pub', position: 2, media: media('pub') },
        { mediaItemId: 'm-untracked', position: 3, media: media('untracked') },
      ],
    },
    {
      id: 'c-priv',
      name: 'Secret',
      description: null,
      emoji: null,
      visibility: 'private',
      position: 2,
      coverMediaItemId: null,
      items: [],
    },
  ],
}

describe('reaches', () => {
  it('follows the database rules', () => {
    expect(reaches('private', 'follower', 'public')).toBe(false)
    expect(reaches('followers', 'follower', 'private')).toBe(true)
    expect(reaches('followers', 'visitor', 'public')).toBe(false)
    expect(reaches('public', 'visitor', 'public')).toBe(true)
    // A private profile limits everything under it.
    expect(reaches('public', 'visitor', 'private')).toBe(false)
    expect(reaches('private', 'owner', 'private')).toBe(true)
  })
})

describe('asSeenBy', () => {
  it('gives the owner everything', () => {
    expect(asSeenBy(content, 'owner', 'public')).toBe(content)
  })

  it('never shows private entries or collections to followers', () => {
    const seen = asSeenBy(content, 'follower', 'public')
    expect(seen.entries.map((e) => e.id)).toEqual(['fol', 'pub'])
    expect(seen.favorites).toEqual(['pub', 'fol'])
    expect(seen.collections.map((c) => c.id)).toEqual(['c-pub'])
  })

  it('hides privately tracked titles inside shared collections', () => {
    const seen = asSeenBy(content, 'visitor', 'public')
    expect(seen.collections[0]?.items.map((i) => i.mediaItemId)).toEqual(['m-pub', 'm-untracked'])
    expect(seen.entries.map((e) => e.id)).toEqual(['pub'])
  })

  it('shows nothing to non-followers of a private profile', () => {
    expect(asSeenBy(content, 'visitor', 'private')).toEqual({
      entries: [],
      favorites: [],
      collections: [],
    })
  })
})

describe('profile layout', () => {
  it('drops unknown values and appends missing sections', () => {
    const layout = readLayout({
      sections: ['stats', 'bogus', 'top10', 'top10'],
      hidden: ['collections', 'nope'],
      stats: ['hours', 'weird'],
      poster_wall: true,
    })
    // A layout saved before showcases existed shows it first.
    expect(layout.sections.slice(0, 3)).toEqual(['showcase', 'stats', 'top10'])
    expect(layout.sections).toHaveLength(SECTION_IDS.length)
    expect(layout.hidden).toEqual(['collections'])
    expect(layout.stats).toEqual(['hours'])
    expect(layout.posterWall).toBe(true)
  })

  it('falls back to defaults for junk', () => {
    const layout = readLayout(null)
    expect(layout.sections).toEqual([...SECTION_IDS])
    expect(layout.stats).toEqual(['titles', 'completed', 'episodes', 'films'])
    expect(layout.posterWall).toBe(false)
  })

  it('round-trips through the stored shape', () => {
    const layout = readLayout({ sections: ['hero', 'collections'], hidden: [], stats: [] })
    expect(readLayout(writeLayout(layout))).toEqual(layout)
  })

  it('moves items one step and ignores moves off the ends', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b'])
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
  })
})

describe('profile library', () => {
  const on = (
    id: string,
    m: Partial<MediaSummary>,
    status: ProfileEntry['status'] = 'completed',
  ) => ({
    ...entry(id, 'public'),
    status,
    media: { ...media(id), ...m },
  })
  const all = [
    on('film', { originalLanguage: 'ml' }),
    on('series', { kind: 'series', originalLanguage: 'en' }),
    on('anime', { kind: 'series', category: 'anime', originalLanguage: 'ja' }),
    on('anime film', { category: 'anime', originalLanguage: 'ja' }),
    on('watching', { originalLanguage: 'ta' }, 'watching'),
    on('planned', { originalLanguage: 'ta' }, 'planned'),
  ]

  it('holds completed titles only, counted by type', () => {
    const shelf = buildShelf(all, 'all', null)
    expect(shelf.counts).toEqual({ all: 4, movie: 1, series: 1, anime: 2 })
    expect(shelf.languages.map((l) => `${l.name} ${l.count}`)).toEqual([
      'Japanese 2',
      'English 1',
      'Malayalam 1',
    ])
  })

  it('narrows by type and language together', () => {
    expect(buildShelf(all, 'anime', null).entries.map((e) => e.id)).toEqual(['anime', 'anime film'])
    expect(buildShelf(all, 'all', 'ml').entries.map((e) => e.id)).toEqual(['film'])
    const none = buildShelf(all, 'movie', 'ja')
    expect(none.entries).toEqual([])
    // The languages stay put, so a filter can always be undone.
    expect(none.languages).toHaveLength(3)
  })
})
