import { today } from '@/features/library/entry'
import { airingLine, upcoming } from '@/features/watch/airing'
import type { CatalogDetails } from '@catalog/contract'
import { ExternalLink, Film } from 'lucide-react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/button'
import { kindLabel, languageName } from '@/lib/format'
import type { MediaSummary } from '@/types/media'
import { CatalogError } from '../api'
import {
  toMediaSummary,
  useCatalogDetails,
  useLibraryEntryForSource,
  useMediaItem,
  type CatalogRef,
} from '../queries'
import { PROVIDER_NAMES } from '../searchFilters'
import { EpisodeGuide } from './EpisodeGuide'
import { LibraryAction } from './LibraryAction'
import { YourEntry } from './YourEntry'
import { RelatedTitles } from './RelatedTitles'
import { TitleSkeleton, TitleView } from './TitleView'

export function TitleNotFound() {
  return (
    <EmptyState
      icon={Film}
      title="Title not found"
      action={
        <Button asChild>
          <Link to="/search">Search the catalogue</Link>
        </Button>
      }
    >
      This link doesn’t match a title in the catalogue.
    </EmptyState>
  )
}

function Credits({ credits }: { credits: CatalogDetails['credits'] }) {
  if (credits.length === 0) return null
  return (
    <section aria-labelledby="credits-heading" className="space-y-3">
      <h2 id="credits-heading" className="font-display text-xl">
        Credits
      </h2>
      <ul className="space-y-2 text-sm">
        {credits.map((person) => (
          <li key={`${person.name}-${person.role}`}>
            <span className="text-foreground">{person.name}</span>
            <span className="text-muted-foreground"> · {person.role}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function factsFor(d: CatalogDetails, now = today()) {
  const coming = upcoming(d, now)
  return [
    d.releaseYear,
    kindLabel(d),
    languageName(d.originalLanguage),
    d.runtimeMinutes ? `${d.runtimeMinutes} min${d.kind === 'series' ? ' per episode' : ''}` : null,
    d.seasonCount ? `${d.seasonCount} ${d.seasonCount === 1 ? 'season' : 'seasons'}` : null,
    d.kind === 'series' && d.episodeCount ? `${d.episodeCount} episodes` : null,
    d.status,
    coming && airingLine(coming, now),
  ]
}

/** A provider title, with live details from catalog-details. */
export function CatalogTitle({ catalogRef }: { catalogRef: CatalogRef }) {
  const details = useCatalogDetails(catalogRef)
  const membership = useLibraryEntryForSource(catalogRef)

  if (details.isPending) return <TitleSkeleton />
  if (details.isError) {
    if (details.error instanceof CatalogError && details.error.code === 'not_found')
      return <TitleNotFound />
    return <ErrorState message={details.error.message} onRetry={() => void details.refetch()} />
  }

  const d = details.data
  const source = PROVIDER_NAMES[d.provider]
  return (
    <TitleView
      media={toMediaSummary(d)}
      facts={factsFor(d)}
      tagline={d.tagline}
      footer={<RelatedTitles catalogRef={catalogRef} self={d.key} />}
      action={
        <LibraryAction
          media={d}
          entry={membership.data?.entry}
          loading={membership.isPending}
          source={
            d.kind === 'series'
              ? { ref: catalogRef, seasons: d.seasons, total: d.episodeCount }
              : undefined
          }
          target={{
            type: 'catalog',
            provider: catalogRef.provider,
            providerMediaType: catalogRef.providerMediaType,
            providerId: catalogRef.providerId,
          }}
        />
      }
      aside={
        <>
          <Credits credits={d.credits} />
          {d.externalUrl && (
            <a
              href={d.externalUrl}
              target="_blank"
              rel="noreferrer"
              className="text-foreground inline-flex items-center gap-2 text-sm underline underline-offset-4"
            >
              View on {source}
              <ExternalLink aria-hidden className="size-3.5" />
            </a>
          )}
          <p className="text-muted-foreground text-xs">
            {d.provider === 'tmdb'
              ? 'Details and images from TMDB.'
              : 'Details from MyAnimeList, via the unofficial Tenrai API.'}
          </p>
        </>
      }
    >
      {membership.data?.entry && <YourEntry entry={membership.data.entry} />}
      {d.seasons.length > 0 && (
        <EpisodeGuide
          catalogRef={catalogRef}
          seasons={d.seasons}
          entry={membership.data?.entry ?? null}
          totalEpisodes={d.episodeCount}
        />
      )}
    </TitleView>
  )
}

/** A saved catalogue row. Provider-backed rows show live details; hand-entered ones show what was entered. */
export function SavedTitle({ id }: { id: string }) {
  const saved = useMediaItem(id)

  if (saved.isPending) return <TitleSkeleton />
  if (saved.isError)
    return <ErrorState message={saved.error.message} onRetry={() => void saved.refetch()} />
  if (!saved.data) return <TitleNotFound />

  const { item, entry } = saved.data
  const source = item.media_sources[0]
  if (source) {
    return (
      <CatalogTitle
        catalogRef={{
          provider: source.provider as CatalogRef['provider'],
          providerMediaType: source.provider_media_type as CatalogRef['providerMediaType'],
          providerId: source.provider_item_id,
        }}
      />
    )
  }

  const media: MediaSummary = {
    id: item.id,
    title: item.title,
    originalTitle: item.original_title,
    originalLanguage: item.original_language,
    releaseYear: item.release_year,
    kind: item.kind,
    category: item.category,
    posterUrl: item.poster_url,
    backdropUrl: item.backdrop_url,
    overview: item.overview,
    genres: item.genres,
  }
  return (
    <TitleView
      media={media}
      facts={[
        item.release_year,
        kindLabel(item),
        languageName(item.original_language),
        item.runtime_minutes ? `${item.runtime_minutes} min` : null,
        item.known_episode_count ? `${item.known_episode_count} episodes` : null,
      ]}
      action={
        <LibraryAction
          media={item}
          entry={entry}
          loading={false}
          source={
            item.kind === 'series'
              ? { ref: null, seasons: [], total: item.known_episode_count }
              : undefined
          }
          target={{ type: 'existing', mediaItemId: item.id }}
        />
      }
      aside={
        <p className="text-muted-foreground text-xs">
          {item.is_manual
            ? 'Added by hand — no catalogue lists this title yet.'
            : 'Saved catalogue entry.'}
        </p>
      }
    >
      {entry && item.kind === 'series' && entry.current_episode_number != null && (
        <p className="text-muted-foreground tabular-nums">
          Watched up to episode {entry.current_episode_number}
          {item.known_episode_count ? ` of ${item.known_episode_count}` : ''}
        </p>
      )}
      {entry && <YourEntry entry={entry} />}
    </TitleView>
  )
}
