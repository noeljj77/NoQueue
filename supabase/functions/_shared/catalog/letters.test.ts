import { describe, expect, it } from 'vitest'
import { foldLetters } from './letters.ts'
import { createTenraiAdapter } from './tenrai.ts'
import { mapTmdbPeople } from './tmdb.ts'

describe('foldLetters', () => {
  it('reads Turkish letters typed either way as the same text', () => {
    const plain = 'kis uykusu'
    for (const typed of ['Kış Uykusu', 'KIŞ UYKUSU', 'Kis Uykusu', 'kış uykusu'])
      expect(foldLetters(typed)).toBe(plain)
    expect(foldLetters('Çiçek Taksi')).toBe('cicek taksi')
    expect(foldLetters('Öyle Bir Geçer Zaman ki')).toBe('oyle bir gecer zaman ki')
    expect(foldLetters('Babamın Ceketi')).toBe('babamin ceketi')
    expect(foldLetters('İSTANBUL')).toBe('istanbul')
    expect(foldLetters('ağabey')).toBe('agabey')
  })

  it('handles other letters that don’t decompose', () => {
    expect(foldLetters('Søren Łódź Straße Æon Œuvre')).toBe('soren lodz strasse aeon oeuvre')
    expect(foldLetters('Pokémon')).toBe('pokemon')
  })

  it('leaves other scripts as they are', () => {
    expect(foldLetters('進撃の巨人 ガ')).toBe('進撃の巨人 ガ')
    expect(foldLetters('விக்ரம்')).toBe('விக்ரம்')
    expect(foldLetters('기생충')).toBe('기생충')
  })
})

describe('letter-insensitive catalogue search', () => {
  const ctx = {
    images: {
      secure_base_url: 'https://image.tmdb.org/t/p/',
      poster_sizes: [],
      backdrop_sizes: [],
    },
    genreNames: new Map<number, string>(),
  }
  const person = {
    media_type: 'person',
    id: 1,
    name: 'Kıvanç Tatlıtuğ',
    known_for_department: 'Acting',
    profile_path: null,
    known_for: [{ id: 1 }],
  }

  it('finds people however their name’s letters are typed', () => {
    for (const typed of ['kivanc', 'Kıvanç Tatlıtuğ', 'KIVANÇ', 'kivanc tatlitug'])
      expect(mapTmdbPeople([person], typed, ctx).map((p) => p.name)).toEqual(['Kıvanç Tatlıtuğ'])
  })

  it('asks Tenrai with plain letters, in one request', async () => {
    const asked: string[] = []
    const tenrai = createTenraiAdapter({
      http: {
        fetchImpl: ((url: URL | string) => {
          asked.push(String(url))
          return Promise.resolve(new Response(JSON.stringify({ data: [] }), { status: 200 }))
        }) as typeof fetch,
      },
    })
    await tenrai.search({ query: 'Kış Masalı', kind: 'anime', page: 1 })
    expect(asked).toHaveLength(1)
    expect(new URL(asked[0] as string).searchParams.get('q')).toBe('kis masali')
  })
})
