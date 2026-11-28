import { Link } from 'react-router'
import { Poster } from '@/components/media/Poster'
import type { ProfileCollection } from '@/features/social/audience'
import { hueFromString } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Visibility } from '@/types/media'
import { VISIBILITY_META } from './visibility'

/** A chosen poster, or a collage of the first four. */
export function CollectionCover({
  collection,
  className,
}: {
  collection: Pick<ProfileCollection, 'id' | 'name' | 'emoji' | 'items' | 'coverMediaItemId'>
  className?: string
}) {
  const chosen = collection.items.find((i) => i.mediaItemId === collection.coverMediaItemId)
  const posters = chosen ? [chosen] : collection.items.slice(0, 4)
  const hue = hueFromString(collection.id)

  return (
    <div
      className={cn('relative aspect-[3/2] overflow-hidden rounded-xl', className)}
      style={{ backgroundColor: `oklch(0.26 0.04 ${hue})` }}
    >
      {posters.length === 0 ? (
        <div className="grid size-full place-items-center">
          <span aria-hidden className="text-4xl">
            {collection.emoji || '🎞️'}
          </span>
        </div>
      ) : posters.length === 1 && posters[0] ? (
        <div className="flex size-full items-center justify-center gap-3 p-3">
          <div className="aspect-[2/3] h-full">
            <Poster media={posters[0].media} className="shadow-lg" />
          </div>
        </div>
      ) : (
        <div className="flex size-full items-end justify-center p-3 pb-0">
          {posters.map((item, index) => {
            // Fanned like a hand of cards.
            const offset = index - (posters.length - 1) / 2
            return (
              <div
                key={item.mediaItemId}
                className="-mx-[4%] w-[34%] shrink-0"
                style={{
                  transform: `rotate(${offset * 6}deg) translateY(${Math.abs(offset) * 6}%)`,
                }}
              >
                <Poster media={item.media} fallbackTitle={false} className="shadow-lg" />
              </div>
            )
          })}
        </div>
      )}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 to-transparent"
      />
    </div>
  )
}

export function VisibilityTag({ visibility }: { visibility: Visibility }) {
  const meta = VISIBILITY_META[visibility]
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
      <meta.icon aria-hidden className="size-3" />
      {meta.label}
    </span>
  )
}

/** Cover, name and count; the whole card links to the collection. */
export function CollectionCard({
  collection,
  showVisibility = false,
}: {
  collection: ProfileCollection
  showVisibility?: boolean
}) {
  return (
    <article className="group/card relative min-w-0">
      <CollectionCover
        collection={collection}
        className="ease-out-expo transition-transform duration-300 group-focus-within/card:-translate-y-1 group-hover/card:-translate-y-1"
      />
      <div className="mt-3 space-y-1">
        <Link
          to={`/collections/${collection.id}`}
          className="block rounded-sm outline-offset-4 after:absolute after:inset-0 after:content-['']"
        >
          <h3 className="truncate font-medium">
            {collection.emoji && <span className="mr-1.5">{collection.emoji}</span>}
            {collection.name}
          </h3>
        </Link>
        <p className="text-muted-foreground flex items-center gap-2 text-xs">
          <span className="tabular-nums">
            {collection.items.length} {collection.items.length === 1 ? 'title' : 'titles'}
          </span>
          {showVisibility && (
            <>
              <span aria-hidden>·</span>
              <VisibilityTag visibility={collection.visibility} />
            </>
          )}
        </p>
      </div>
    </article>
  )
}
