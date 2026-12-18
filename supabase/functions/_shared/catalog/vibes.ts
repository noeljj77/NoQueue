/**
 * Searches that describe rather than name: "teen drama", "korean thriller",
 * "90s anime". A fixed list of phrases, each standing for TMDB genres and
 * keywords. No model: the ids were checked against TMDB by hand, and a query
 * counts as a description only when every word in it is understood.
 *
 * Shared by the app (to read the search box) and the catalogue function (to
 * turn the phrases back into TMDB filters), so both agree on what a phrase is.
 */
import type { KindFilter } from './contract.ts'

/** What one phrase asks of TMDB's discover for films or for series. */
export interface Facet {
  /** Every one of these genres. */
  genres?: number[]
  /** At least one of these genres. */
  anyGenres?: number[]
  /** At least one of these keywords. */
  keywords?: number[]
}

export interface Vibe {
  id: string
  /** As shown back to the person, e.g. "Romantic comedy". */
  label: string
  /** Lower-case ways of saying it, longest first wins. */
  phrases: string[]
  movie?: Facet
  tv?: Facet
  /** Only makes sense for this kind, e.g. isekai is anime. */
  kind?: KindFilter
  /** First and last year, for decades. */
  years?: [number, number]
  /** Jargon ("romcom", "isekai") rather than a word a title could be named. */
  coined?: true
}

// TMDB genre ids. Films and series have different lists: series have no
// Romance, Thriller, Horror or History, and pair Action with Adventure.
const G = {
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  history: 36,
  horror: 27,
  music: 10402,
  mystery: 9648,
  romance: 10749,
  scifi: 878,
  thriller: 53,
  war: 10752,
  western: 37,
  tvAction: 10759,
  tvKids: 10762,
  tvReality: 10764,
  tvScifi: 10765,
  tvWar: 10768,
} as const

/** The same keywords for films and series. */
const both = (...keywords: number[]): Pick<Vibe, 'movie' | 'tv'> => ({
  movie: { keywords },
  tv: { keywords },
})

const decade = (start: number, ...phrases: string[]): Vibe => ({
  id: `${start}s`,
  label: `${start}s`,
  phrases,
  years: [start, start + 9],
  coined: true,
})

export const VIBES: readonly Vibe[] = [
  // Genres
  {
    id: 'action',
    label: 'Action',
    phrases: ['action'],
    movie: { genres: [G.action] },
    tv: { genres: [G.tvAction] },
  },
  {
    id: 'adventure',
    label: 'Adventure',
    phrases: ['adventure', 'adventures'],
    movie: { genres: [G.adventure] },
    tv: { genres: [G.tvAction] },
  },
  {
    id: 'comedy',
    label: 'Comedy',
    phrases: ['comedy', 'comedies', 'funny'],
    movie: { genres: [G.comedy] },
    tv: { genres: [G.comedy] },
  },
  {
    id: 'drama',
    label: 'Drama',
    phrases: ['drama', 'dramas'],
    movie: { genres: [G.drama] },
    tv: { genres: [G.drama] },
  },
  {
    id: 'crime',
    label: 'Crime',
    phrases: ['crime'],
    movie: { genres: [G.crime] },
    tv: { genres: [G.crime] },
  },
  {
    id: 'documentary',
    coined: true,
    label: 'Documentary',
    phrases: ['documentary', 'documentaries', 'docuseries', 'docs'],
    movie: { genres: [G.documentary] },
    tv: { genres: [G.documentary] },
  },
  {
    id: 'fantasy',
    label: 'Fantasy',
    phrases: ['fantasy'],
    movie: { genres: [G.fantasy] },
    tv: { genres: [G.tvScifi] },
  },
  {
    id: 'scifi',
    coined: true,
    label: 'Science fiction',
    phrases: ['sci-fi', 'scifi', 'sci fi', 'science fiction'],
    movie: { genres: [G.scifi] },
    tv: { genres: [G.tvScifi] },
  },
  {
    id: 'horror',
    label: 'Horror',
    phrases: ['horror', 'scary'],
    movie: { genres: [G.horror] },
    tv: { keywords: [315058, 295907, 6152] },
  },
  {
    id: 'thriller',
    label: 'Thriller',
    phrases: ['thriller', 'thrillers'],
    movie: { genres: [G.thriller] },
    tv: { anyGenres: [G.crime, G.mystery] },
  },
  {
    id: 'mystery',
    label: 'Mystery',
    phrases: ['mystery', 'mysteries', 'whodunit', 'whodunnit', 'murder mystery'],
    movie: { genres: [G.mystery] },
    tv: { genres: [G.mystery] },
  },
  {
    id: 'romance',
    label: 'Romance',
    phrases: ['romance', 'romances', 'romantic', 'love story', 'love stories'],
    movie: { genres: [G.romance] },
    tv: { keywords: [9840] },
  },
  {
    id: 'war',
    label: 'War',
    phrases: ['war'],
    movie: { genres: [G.war] },
    tv: { genres: [G.tvWar] },
  },
  {
    id: 'western',
    label: 'Western',
    phrases: ['western', 'westerns'],
    movie: { genres: [G.western] },
    tv: { genres: [G.western] },
  },
  {
    id: 'family',
    label: 'Family',
    phrases: ['family', 'kids', 'for kids', 'children’s', "children's"],
    movie: { genres: [G.family] },
    tv: { anyGenres: [G.family, G.tvKids] },
  },
  {
    id: 'animated',
    label: 'Animated',
    phrases: ['animated', 'animation', 'cartoon', 'cartoons'],
    movie: { genres: [G.animation] },
    tv: { genres: [G.animation] },
  },
  {
    id: 'historical',
    label: 'Historical',
    phrases: ['historical', 'history', 'period', 'period drama', 'period dramas'],
    movie: { genres: [G.history] },
    tv: { keywords: [15126, 15060, 192772] },
  },
  {
    id: 'reality',
    coined: true,
    label: 'Reality',
    phrases: ['reality', 'reality tv', 'reality show', 'reality shows'],
    tv: { genres: [G.tvReality] },
  },
  {
    id: 'musical',
    label: 'Musical',
    phrases: ['musical', 'musicals'],
    ...both(4344),
  },

  // Kinds of story
  {
    id: 'romcom',
    coined: true,
    label: 'Romantic comedy',
    phrases: [
      'romcom',
      'romcoms',
      'rom com',
      'rom coms',
      'rom-com',
      'rom-coms',
      'romantic comedy',
      'romantic comedies',
    ],
    ...both(9799),
  },
  {
    id: 'teen',
    label: 'Teen',
    phrases: ['teen', 'teens', 'teenage', 'teenager', 'teenagers', 'high school', 'highschool'],
    // TMDB tags series "teen drama"; films mostly "high school" and "teenager".
    movie: { keywords: [6270, 296608, 11870] },
    tv: { keywords: [6270, 296608, 193400] },
  },
  {
    id: 'teen-drama',
    coined: true,
    label: 'Teen drama',
    phrases: ['teen drama', 'teen dramas', 'high school drama', 'high school dramas'],
    movie: { genres: [G.drama], keywords: [6270, 296608] },
    tv: { genres: [G.drama], keywords: [6270, 296608, 193400] },
  },
  {
    id: 'coming-of-age',
    coined: true,
    label: 'Coming of age',
    phrases: ['coming of age', 'coming-of-age'],
    ...both(10683),
  },
  {
    id: 'sitcom',
    coined: true,
    label: 'Sitcom',
    phrases: ['sitcom', 'sitcoms'],
    tv: { genres: [G.comedy], keywords: [193171, 210605] },
  },
  {
    id: 'dark-comedy',
    coined: true,
    label: 'Dark comedy',
    phrases: ['dark comedy', 'dark comedies', 'black comedy', 'black comedies'],
    ...both(10123),
  },
  {
    id: 'satire',
    label: 'Satire',
    phrases: ['satire', 'satirical'],
    ...both(8201),
  },
  {
    id: 'psychological',
    coined: true,
    label: 'Psychological thriller',
    phrases: ['psychological thriller', 'psychological thrillers', 'psychological'],
    ...both(12565, 272553),
  },
  {
    id: 'true-crime',
    coined: true,
    label: 'True crime',
    phrases: ['true crime'],
    ...both(33722),
  },
  {
    id: 'feel-good',
    label: 'Feel-good',
    phrases: ['feel good', 'feel-good', 'feelgood', 'wholesome', 'heartwarming', 'comfort'],
    ...both(383896, 335803, 319357),
  },
  {
    id: 'tearjerker',
    label: 'Tearjerker',
    phrases: ['tearjerker', 'tearjerkers', 'sad'],
    ...both(156924),
  },
  { id: 'time-travel', label: 'Time travel', phrases: ['time travel'], ...both(4379) },
  { id: 'time-loop', label: 'Time loop', phrases: ['time loop', 'time loops'], ...both(10854) },
  { id: 'heist', label: 'Heist', phrases: ['heist', 'heists'], ...both(10051) },
  {
    id: 'serial-killer',
    label: 'Serial killer',
    phrases: ['serial killer', 'serial killers'],
    ...both(10714),
  },
  { id: 'zombie', label: 'Zombies', phrases: ['zombie', 'zombies'], ...both(12377) },
  { id: 'vampire', label: 'Vampires', phrases: ['vampire', 'vampires'], ...both(3133) },
  {
    id: 'supernatural',
    label: 'Supernatural',
    phrases: ['supernatural', 'ghost', 'ghosts', 'haunted', 'haunted house'],
    ...both(6152, 162846, 3358),
  },
  { id: 'witch', label: 'Witches', phrases: ['witch', 'witches'], ...both(616) },
  { id: 'slasher', label: 'Slasher', phrases: ['slasher', 'slashers'], ...both(12339) },
  {
    id: 'superhero',
    label: 'Superheroes',
    phrases: ['superhero', 'superheroes', 'super hero', 'super heroes'],
    ...both(9715),
  },
  {
    id: 'dystopia',
    label: 'Dystopia',
    phrases: ['dystopia', 'dystopian', 'post-apocalyptic', 'post apocalyptic', 'apocalypse'],
    ...both(4565, 4458),
  },
  {
    id: 'space',
    label: 'Space',
    phrases: ['space', 'outer space', 'set in space'],
    ...both(9882, 252634),
  },
  { id: 'aliens', label: 'Aliens', phrases: ['alien', 'aliens'], ...both(273439) },
  { id: 'cyberpunk', label: 'Cyberpunk', phrases: ['cyberpunk'], ...both(12190) },
  { id: 'survival', label: 'Survival', phrases: ['survival'], ...both(10349) },
  {
    id: 'found-footage',
    coined: true,
    label: 'Found footage',
    phrases: ['found footage'],
    ...both(163053),
  },
  {
    id: 'mockumentary',
    coined: true,
    label: 'Mockumentary',
    phrases: ['mockumentary'],
    ...both(11800),
  },
  {
    id: 'martial-arts',
    label: 'Martial arts',
    phrases: ['martial arts', 'kung fu'],
    ...both(779, 780),
  },
  { id: 'samurai', label: 'Samurai', phrases: ['samurai'], ...both(1462) },
  {
    id: 'gangster',
    label: 'Gangsters',
    phrases: ['gangster', 'gangsters', 'mafia', 'mob'],
    ...both(3149, 10391),
  },
  {
    id: 'spy',
    label: 'Spies',
    phrases: ['spy', 'spies', 'espionage'],
    ...both(470, 5265),
  },
  {
    id: 'detective',
    label: 'Detectives',
    phrases: ['detective', 'detectives', 'police', 'cop', 'cops'],
    ...both(703, 6149),
  },
  {
    id: 'legal',
    label: 'Legal',
    phrases: ['legal', 'legal drama', 'legal dramas', 'courtroom', 'lawyer', 'lawyers'],
    ...both(33519, 222517, 10909),
  },
  {
    id: 'medical',
    label: 'Medical',
    phrases: ['medical', 'medical drama', 'medical dramas', 'hospital', 'doctor', 'doctors'],
    ...both(208788, 11612),
  },
  {
    id: 'workplace',
    label: 'Workplace',
    phrases: ['workplace', 'office comedy'],
    ...both(6282, 210605),
  },
  { id: 'revenge', label: 'Revenge', phrases: ['revenge'], ...both(9748) },
  { id: 'small-town', label: 'Small town', phrases: ['small town'], ...both(1415) },
  { id: 'road-trip', label: 'Road trip', phrases: ['road trip', 'road trips'], ...both(7312) },
  { id: 'underdog', label: 'Underdog', phrases: ['underdog', 'underdogs'], ...both(240) },
  {
    id: 'sports',
    label: 'Sports',
    phrases: ['sports', 'sport'],
    ...both(6075, 209476, 5719, 13042),
  },
  { id: 'cricket', label: 'Cricket', phrases: ['cricket'], ...both(5719) },
  { id: 'football', label: 'Football', phrases: ['football', 'soccer'], ...both(13042) },
  { id: 'boxing', label: 'Boxing', phrases: ['boxing'], ...both(209476) },
  { id: 'cooking', label: 'Cooking', phrases: ['cooking', 'food'], ...both(1918) },
  { id: 'christmas', label: 'Christmas', phrases: ['christmas'], ...both(207317) },
  { id: 'wedding', label: 'Weddings', phrases: ['wedding', 'weddings'], ...both(13027) },
  { id: 'anthology', label: 'Anthology', phrases: ['anthology', 'anthologies'], ...both(9706) },
  { id: 'biopic', label: 'Biopic', phrases: ['biopic', 'biopics', 'biography'], ...both(5565) },
  {
    id: 'music-band',
    label: 'Bands',
    phrases: ['band', 'bands', 'idol', 'idols'],
    ...both(311916, 287664),
  },
  { id: 'dark-fantasy', label: 'Dark fantasy', phrases: ['dark fantasy'], ...both(177895) },

  // Anime
  {
    id: 'isekai',
    coined: true,
    label: 'Isekai',
    phrases: ['isekai', 'another world', 'parallel world'],
    kind: 'anime',
    ...both(237451, 33465),
  },
  {
    id: 'mecha',
    coined: true,
    label: 'Mecha',
    phrases: ['mecha', 'robots'],
    kind: 'anime',
    ...both(10046),
  },
  {
    id: 'shounen',
    coined: true,
    label: 'Shounen',
    phrases: ['shounen', 'shonen'],
    kind: 'anime',
    ...both(207826),
  },
  {
    id: 'shoujo',
    coined: true,
    label: 'Shoujo',
    phrases: ['shoujo', 'shojo'],
    kind: 'anime',
    ...both(206437),
  },
  {
    id: 'magical-girl',
    coined: true,
    label: 'Magical girl',
    phrases: ['magical girl', 'magical girls', 'mahou shoujo'],
    kind: 'anime',
    ...both(292887),
  },
  {
    id: 'slice-of-life',
    coined: true,
    label: 'Slice of life',
    phrases: ['slice of life', 'slice-of-life', 'iyashikei'],
    ...both(9914),
  },
  {
    id: 'school-life',
    label: 'School life',
    phrases: ['school', 'school life'],
    ...both(10873, 190116),
  },
  { id: 'harem', coined: true, label: 'Harem', phrases: ['harem'], kind: 'anime', ...both(9194) },

  // Decades
  decade(1960, '60s', '1960s', 'sixties'),
  decade(1970, '70s', '1970s', 'seventies'),
  decade(1980, '80s', '1980s', 'eighties'),
  decade(1990, '90s', '1990s', 'nineties'),
  decade(2000, '2000s', 'noughties'),
  decade(2010, '2010s'),
  decade(2020, '2020s'),
]

const BY_ID = new Map(VIBES.map((v) => [v.id, v]))

export function vibeById(id: string): Vibe | undefined {
  return BY_ID.get(id)
}

/** Words for a kind, in a description. ("Drama" is a genre here, not a series.) */
const KIND_PHRASES: Record<string, KindFilter> = {
  movie: 'movie',
  movies: 'movie',
  film: 'movie',
  films: 'movie',
  series: 'series',
  show: 'series',
  shows: 'series',
  'tv show': 'series',
  'tv shows': 'series',
  'tv series': 'series',
  tv: 'series',
  anime: 'anime',
  animes: 'anime',
}

/** Ways of saying a language beyond its name, which comes from the catalogue's list. */
const LANGUAGE_ALIASES: Record<string, { code: string; kind?: KindFilter }> = {
  bollywood: { code: 'hi', kind: 'movie' },
  tollywood: { code: 'te', kind: 'movie' },
  kollywood: { code: 'ta', kind: 'movie' },
  mollywood: { code: 'ml', kind: 'movie' },
  'k-drama': { code: 'ko', kind: 'series' },
  'k-dramas': { code: 'ko', kind: 'series' },
  kdrama: { code: 'ko', kind: 'series' },
  kdramas: { code: 'ko', kind: 'series' },
  'j-drama': { code: 'ja', kind: 'series' },
  'j-dramas': { code: 'ja', kind: 'series' },
  'c-drama': { code: 'zh', kind: 'series' },
  'c-dramas': { code: 'zh', kind: 'series' },
}

/** Languages a description can name before the catalogue's own list has loaded. */
const KNOWN_LANGUAGES: readonly { code: string; name: string }[] = [
  { code: 'en', name: 'English' },
  { code: 'ko', name: 'Korean' },
  { code: 'ja', name: 'Japanese' },
  { code: 'zh', name: 'Chinese' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ml', name: 'Malayalam' },
  { code: 'ta', name: 'Tamil' },
  { code: 'te', name: 'Telugu' },
  { code: 'kn', name: 'Kannada' },
  { code: 'bn', name: 'Bengali' },
  { code: 'mr', name: 'Marathi' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'tr', name: 'Turkish' },
  { code: 'th', name: 'Thai' },
]

/** Words that join a description without changing it: "movies about time travel". */
// Not "the": "the office" is a title, not a workplace story.
const FILLER = new Set(['a', 'an', 'and', 'about', 'with', 'set', 'in', 'from', '&'])

/** What a descriptive search turned out to ask for. */
export interface Description {
  vibes: string[]
  kind?: KindFilter
  language?: { code: string; name: string }
  /** Each understood part, in the order typed, e.g. ["Korean", "Thriller", "Series"]. */
  parts: { phrase: string; label: string }[]
  /** One plain word that a title could be named too ("revenge"), so that title comes first. */
  mayBeTitle: boolean
}

const KIND_LABELS: Record<KindFilter, string> = {
  all: 'Everything',
  movie: 'Films',
  series: 'Series',
  anime: 'Anime',
}

/**
 * Reads a query as a description, or returns null when any word isn't
 * understood, so titles and names are searched as typed. At least one genre,
 * story or decade is needed: "korean" or "movies" alone mean something else.
 */
export function readDescription(
  query: string,
  languages: readonly { code: string; name: string }[],
): Description | null {
  const words = query
    .toLocaleLowerCase()
    .replace(/[’]/g, "'")
    .replace(/[,.!?;:]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0 || words.length > 8) return null

  const phrases = new Map<
    string,
    { type: 'vibe'; vibe: Vibe } | { type: 'kind'; kind: KindFilter }
  >()
  for (const vibe of VIBES) for (const p of vibe.phrases) phrases.set(p, { type: 'vibe', vibe })
  for (const [p, kind] of Object.entries(KIND_PHRASES)) phrases.set(p, { type: 'kind', kind })
  const longest = Math.max(...[...phrases.keys()].map((p) => p.split(' ').length))

  const vibes: string[] = []
  const parts: Description['parts'] = []
  let kind: KindFilter | undefined
  let language: Description['language']

  for (let i = 0; i < words.length;) {
    let matched = false
    for (let n = Math.min(longest, words.length - i); n >= 1 && !matched; n--) {
      const phrase = words.slice(i, i + n).join(' ')
      const found = phrases.get(phrase)
      if (found?.type === 'vibe') {
        if (!vibes.includes(found.vibe.id)) {
          vibes.push(found.vibe.id)
          parts.push({ phrase, label: found.vibe.label })
        }
      } else if (found?.type === 'kind') {
        if (kind && kind !== found.kind) return null
        kind = found.kind
        parts.push({ phrase, label: KIND_LABELS[found.kind] })
      } else if (n === 1) {
        const alias = LANGUAGE_ALIASES[phrase]
        const named = [...languages, ...KNOWN_LANGUAGES].find(
          (l) => l.name.toLocaleLowerCase() === phrase,
        )
        const code = alias?.code ?? named?.code
        if (code) {
          if (language && language.code !== code) return null
          const name =
            named?.name ??
            [...languages, ...KNOWN_LANGUAGES].find((l) => l.code === code)?.name ??
            phrase
          language = { code, name }
          parts.push({
            phrase,
            label: alias ? phrase.replace(/^\w/, (c) => c.toUpperCase()) : name,
          })
          if (alias?.kind) {
            if (kind && kind !== alias.kind) return null
            kind = alias.kind
          }
        } else if (!FILLER.has(phrase)) return null
        else {
          i += 1
          matched = true
          continue
        }
      } else continue
      i += n
      matched = true
    }
    if (!matched) return null
  }

  if (vibes.length === 0) return null
  // Teen and drama together are the teen-drama phrase, typed apart.
  if (vibes.includes('teen') && vibes.includes('drama')) {
    vibes.splice(vibes.indexOf('drama'), 1)
    vibes.splice(vibes.indexOf('teen'), 1, 'teen-drama')
  }
  // A story only told in one kind decides the kind, when none was typed.
  kind ??= vibes.map((id) => BY_ID.get(id)?.kind).find(Boolean)
  const only = parts.length === 1 ? BY_ID.get(vibes[0] ?? '') : undefined
  return { vibes, kind, language, parts, mayBeTitle: !!only && !only.coined }
}

/** One kind of title's TMDB discover filters for a set of phrases, or null when they don't apply to it. */
export function discoverFilters(
  ids: readonly string[],
  type: 'movie' | 'tv',
): {
  genres: number[]
  anyGenres: number[]
  keywords: number[]
  years?: [number, number]
} | null {
  const genres = new Set<number>()
  const anyGenres = new Set<number>()
  const keywords = new Set<number>()
  let years: [number, number] | undefined
  for (const id of ids) {
    const vibe = BY_ID.get(id)
    if (!vibe) continue
    if (vibe.years) {
      years = years
        ? [Math.max(years[0], vibe.years[0]), Math.min(years[1], vibe.years[1])]
        : vibe.years
      continue
    }
    const facet = vibe[type]
    // A phrase that doesn't apply to this kind (reality films) rules it out.
    if (!facet) return null
    facet.genres?.forEach((g) => genres.add(g))
    facet.anyGenres?.forEach((g) => anyGenres.add(g))
    // TMDB can't group keywords, so several stories widen rather than narrow.
    facet.keywords?.forEach((k) => keywords.add(k))
  }
  if (years && years[0] > years[1]) return null
  return { genres: [...genres], anyGenres: [...anyGenres], keywords: [...keywords], years }
}
