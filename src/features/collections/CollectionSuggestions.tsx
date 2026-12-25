import { problem } from '@/lib/problem'
import { fitsTopic, readTopic } from '@catalog/vibes'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ListChecks, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PosterCard } from '@/components/media/PosterCard'
import { PosterRail, RailItem } from '@/components/media/PosterRail'
import { Button } from '@/components/ui/button'
import { loadSuggestions } from '@/features/catalog/api'
import { useCatalogMeta } from '@/features/catalog/queries'
import { RelatedCard } from '@/features/catalog/title/RelatedTitles'
import type { LibraryEntry } from '@/features/library/queries'
import { becauseLine } from '@/features/recommended/recommended'
import type { ProfileCollection } from '@/features/social/audience'
import { PickSeveral } from './PickSeveral'
import { useAddCollectionItems, useToggleCollectionItem } from './queries'

/** How many of the collection's newest titles to find more like. */
const SEEDS = 10
const FROM_LIBRARY = 12
const NEW_FINDS = 14

const sameTitle = (m: { title: string; releaseYear?: number | null }) =>
  `${m.title.toLocaleLowerCase()} (${m.releaseYear ?? ''})`

const isCatalogKey = (id: string) => /^(tmdb|tenrai)-(movie|tv|anime)-\d+$/.test(id)

/**
 * Titles for a collection, for its owner: first what's already in their library
 * and fits the name, then new finds, which go into the library and the collection
 * in one tap. Nothing is said when nothing fits.
 */
export function CollectionSuggestions({
  collection,
  library,
}: {
  collection: ProfileCollection
  library: LibraryEntry[]
}) {
  const meta = useCatalogMeta()
  const toggle = useToggleCollectionItem()
  const addMany = useAddCollectionItems()
  const [picking, setPicking] = useState(false)
  const topic = readTopic([collection.name, collection.description], meta.data?.languages ?? [])

  const inCollection = new Set(collection.items.map((i) => i.mediaItemId))
  const keysIn = collection.items.map((i) => i.media.id).filter(isCatalogKey)
  const seeds = collection.items
    .filter((i) => /^tmdb-(movie|tv)-\d+$/.test(i.media.id))
    .slice(-SEEDS)
    .reverse()
    .map((i) => ({ key: i.media.id, title: i.media.title }))

  const fitting = topic
    ? library
        .filter((e) => !inCollection.has(e.row.media_item_id))
        .filter((e) =>
          fitsTopic(
            {
              kind: e.media.kind,
              category: e.media.category,
              originalLanguage: e.media.originalLanguage ?? null,
              releaseYear: e.media.releaseYear ?? null,
              genres: e.media.genres ?? [],
            },
            topic,
          ),
        )
    : []
  const fromLibrary = fitting.slice(0, FROM_LIBRARY)

  const request = {
    mode: 'suggest' as const,
    kind: topic?.kind ?? 'all',
    language: topic?.language?.code,
    vibes: topic?.vibes.length ? topic.vibes : undefined,
    seeds,
    exclude: keysIn,
  }
  const wanted = !!topic || seeds.length > 0
  const suggested = useQuery({
    // The exclusions follow the seeds, so they needn't be in the key.
    queryKey: ['catalog', 'suggest', request.kind, request.language, request.vibes, seeds],
    queryFn: ({ signal }) => loadSuggestions(request, signal),
    enabled: wanted,
    staleTime: 30 * 60_000,
    placeholderData: keepPreviousData,
    retry: false,
  })
  // What's been added since, to the library or here, goes at once.
  // The same title from another catalogue counts too, by its name and year.
  const known = [...library.map((e) => e.media), ...collection.items.map((i) => i.media)]
  const mine = new Set([...known.map((m) => m.id), ...known.map((m) => sameTitle(m))])
  const finds = (suggested.data?.suggestions ?? [])
    .filter((s) => !mine.has(s.item.key) && !mine.has(sameTitle(s.item)))
    .slice(0, NEW_FINDS)

  const addTo = {
    name: collection.name,
    add: (mediaItemId: string) =>
      toggle.mutateAsync({ collectionId: collection.id, mediaItemId, add: true }),
  }

  if (fromLibrary.length === 0 && finds.length === 0) return null
  return (
    <section aria-labelledby="suggestions-heading" className="space-y-8">
      <header className="space-y-1">
        <h2 id="suggestions-heading" className="font-display text-2xl">
          For this collection
        </h2>
        <p className="text-muted-foreground text-sm">
          {topic
            ? `Going by the name: ${topic.parts.map((p) => p.label).join(', ')}${seeds.length > 0 ? ', and what’s in it' : ''}.`
            : 'Going by what’s in it.'}
        </p>
      </header>

      {fromLibrary.length > 0 && (
        <PosterRail
          title="From your library"
          action={
            <Button variant="ghost" size="sm" onClick={() => setPicking(true)}>
              <ListChecks data-icon="inline-start" aria-hidden />
              {fitting.length > FROM_LIBRARY ? `See all ${fitting.length}` : 'Pick several'}
            </Button>
          }
        >
          {fromLibrary.map((entry) => (
            <RailItem key={entry.id}>
              <PosterCard
                media={entry.media}
                note={
                  <Button
                    variant="outline"
                    size="sm"
                    className="relative z-10 mt-1.5"
                    disabled={toggle.isPending}
                    onClick={() =>
                      toggle.mutate(
                        {
                          collectionId: collection.id,
                          mediaItemId: entry.row.media_item_id,
                          add: true,
                        },
                        {
                          onSuccess: () => toast.success(`Added “${entry.media.title}”`),
                          onError: (e) =>
                            toast.error('Couldn’t add it', { description: problem(e) }),
                        },
                      )
                    }
                  >
                    <Plus data-icon="inline-start" aria-hidden />
                    Add<span className="sr-only">: {entry.media.title}</span>
                  </Button>
                }
              />
            </RailItem>
          ))}
        </PosterRail>
      )}

      {finds.length > 0 && (
        <PosterRail title="New finds">
          {finds.map(({ item, because }) => (
            <RailItem key={item.key}>
              <RelatedCard
                item={item}
                entry={undefined}
                canAdd
                addTo={addTo}
                note={because.length > 0 ? becauseLine(because.slice(0, 1)) : undefined}
              />
            </RailItem>
          ))}
        </PosterRail>
      )}
      {picking && (
        <PickSeveral
          collectionName={collection.name}
          entries={fitting}
          busy={addMany.isPending}
          onAdd={(picked) =>
            addMany.mutate(
              {
                collectionId: collection.id,
                mediaItemIds: picked.map((e) => e.row.media_item_id),
              },
              {
                onSuccess: () => {
                  toast.success(
                    picked.length === 1
                      ? `Added “${picked[0]?.media.title}”`
                      : `Added ${picked.length} titles`,
                  )
                  setPicking(false)
                },
                onError: (e) => toast.error('Couldn’t add them', { description: problem(e) }),
              },
            )
          }
          onClose={() => setPicking(false)}
        />
      )}
    </section>
  )
}
