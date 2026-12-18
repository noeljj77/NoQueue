/** The interface every catalogue provider implements. Keeps providers swappable. */
import type {
  CatalogDetails,
  CatalogItem,
  CatalogSort,
  EpisodesResponse,
  KindFilter,
  Person,
  Provider,
  ProviderMediaType,
  RelatedItem,
  RelatedResponse,
} from './contract.ts'

export type FilterName = 'year' | 'language' | 'genre'

export interface SearchParams {
  query: string
  kind: KindFilter
  page: number
  year?: number
  language?: string
  genre?: number
}

export interface BrowseParams extends Omit<SearchParams, 'query'> {
  country?: string
  sort: CatalogSort
  /** A described search's phrases (see vibes.ts). */
  vibes?: string[]
}

/** What one person's list can be narrowed to. */
export interface PersonFilters {
  kind: KindFilter
  year?: number
  language?: string
}

export interface AdapterPage {
  items: CatalogItem[]
  hasMore: boolean
  /** Filters the provider applied itself. The rest are applied to `items` locally. */
  upstream: FilterName[]
  /** People whose name matched a search, when the provider finds people too. */
  people?: Person[]
}

/** The provider can't serve this combination (e.g. a non-Japanese language for an anime-only source). */
export interface Skipped {
  skipped: string
}

export type TtlKind = 'search' | 'details' | 'meta'

/** Memoises a provider call. `parts` identify it; the result must be JSON-serialisable. */
export type Cached = <T>(
  provider: Provider,
  parts: readonly unknown[],
  ttl: TtlKind,
  load: () => Promise<T>,
) => Promise<T>

export const noCache: Cached = (_provider, _parts, _ttl, load) => load()

export interface CatalogAdapter {
  readonly provider: Provider
  search(params: SearchParams): Promise<AdapterPage | Skipped>
  browse(params: BrowseParams): Promise<AdapterPage | Skipped>
  details(type: ProviderMediaType, id: string): Promise<CatalogDetails>
  episodes(
    type: ProviderMediaType,
    id: string,
    season: number,
    page: number,
  ): Promise<EpisodesResponse>
  /** The titles around one: its series and what's like it. */
  related(type: ProviderMediaType, id: string): Promise<RelatedResponse>
  /** One person's films and series, best known first. Only providers that list people. */
  person?(id: string, only: PersonFilters, page: number): Promise<AdapterPage>
  /** What people who liked this one also liked, closest first. Only providers that know. */
  recommendations?(type: 'movie' | 'tv', id: string): Promise<CatalogItem[]>
}

/* Small mapping helpers shared by the adapters. */

/** A catalogue item cut down to what a row of related titles shows. */
export function toRelated(item: CatalogItem, relation: string | null = null): RelatedItem {
  return {
    key: item.key,
    provider: item.provider,
    providerId: item.providerId,
    providerMediaType: item.providerMediaType,
    kind: item.kind,
    title: item.title,
    releaseYear: item.releaseYear,
    posterUrl: item.posterUrl,
    relation,
  }
}

export function cleanText(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

export function isoDate(value: string | null | undefined): string | null {
  const match = value ? /^(\d{4}-\d{2}-\d{2})/.exec(value) : null
  return match ? (match[1] as string) : null
}

export function yearOf(date: string | null): number | null {
  return date ? Number(date.slice(0, 4)) : null
}

export function httpsOrNull(url: string | null | undefined): string | null {
  return url && url.startsWith('https://') ? url : null
}

export function roundScore(value: number | null | undefined): number | null {
  return value != null && value > 0 ? Math.round(value * 10) / 10 : null
}

/** The title in its own script, only when it adds something beyond `title`. */
export function distinctOriginal(title: string, original: string | null): string | null {
  return original && original.toLocaleLowerCase() !== title.toLocaleLowerCase() ? original : null
}
