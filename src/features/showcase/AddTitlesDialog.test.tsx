import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { LibraryEntry } from '@/features/library/queries'
import { AddTitlesDialog } from './AddTitlesDialog'

vi.mock('@/features/catalog/queries', () => ({ useCatalogMeta: () => ({ data: undefined }) }))

const entry = (id: string, title: string, over: Partial<LibraryEntry['media']>) =>
  ({
    id,
    media: {
      id,
      title,
      kind: 'series',
      category: 'general',
      originalLanguage: 'en',
      releaseYear: 2015,
      genres: [],
      ...over,
    },
  }) as unknown as LibraryEntry

const entries = [
  entry('a', 'The Wire', { genres: ['Crime', 'Drama'] }),
  entry('b', 'Frieren', { category: 'anime', originalLanguage: 'ja' }),
  entry('c', 'Akira', { kind: 'movie', category: 'anime', originalLanguage: 'ja' }),
]

function open(shelfName?: string) {
  render(
    <AddTitlesDialog
      entries={entries}
      shelfName={shelfName}
      room={10}
      onAdd={() => {}}
      onClose={() => {}}
    />,
  )
}

describe('AddTitlesDialog', () => {
  it('puts what fits the shelf’s name first', () => {
    open('Anime')
    const fitting = screen.getByRole('region', { name: 'Fits “Anime”' })
    expect(
      within(fitting)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
      // Each also carries its poster's stand-in lettering; the name ends it.
    ).toEqual([expect.stringMatching(/Frieren$/), expect.stringMatching(/Akira$/)])
    const rest = screen.getByRole('region', { name: 'Everything else' })
    expect(within(rest).getAllByRole('listitem')).toHaveLength(1)
    expect(rest).toHaveTextContent('The Wire')
  })

  it('keeps one list when the name says nothing', () => {
    open('My shelf')
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })
})
