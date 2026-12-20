import type { RelatedItem } from '@catalog/contract'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Poster } from '@/components/media/Poster'
import { StatusBadge } from '@/components/media/StatusBadge'
import { useMyLibrary, type LibraryEntry } from '@/features/library/queries'
import { cn } from '@/lib/utils'
import { QuickAdd } from '../QuickAdd'
import { useCatalogRelated, type CatalogRef } from '../queries'

/**
 * The titles around this one: the rest of its series in order, then what people who
 * liked it also liked. Each can be added from here. Shows nothing until it has something.
 */
export function RelatedTitles({ catalogRef, self }: { catalogRef: CatalogRef; self: string }) {
  const related = useCatalogRelated(catalogRef)
  const library = useMyLibrary()
  if (!related.data) return null
  const { series, similar } = related.data
  const mine = new Map((library.data ?? []).map((entry) => [entry.media.id, entry]))
  const canAdd = library.isSuccess
  return (
    <>
      {series && (
        <Row
          id="series"
          heading={series.name ?? 'In this series'}
          items={series.items}
          self={self}
          mine={mine}
          canAdd={canAdd}
        />
      )}
      {similar.length > 0 && (
        <Row
          id="similar"
          heading="More like this"
          items={similar}
          self={self}
          mine={mine}
          canAdd={canAdd}
        />
      )}
    </>
  )
}

function Row({
  id,
  heading,
  items,
  self,
  mine,
  canAdd,
}: {
  id: string
  heading: string
  items: RelatedItem[]
  self: string
  mine: Map<string, LibraryEntry>
  canAdd: boolean
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="min-w-0">
      <h2 id={`${id}-heading`} className="section-label mb-3">
        {heading}
      </h2>
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {items.map((item) => (
          <li key={item.key} className="w-32 shrink-0 snap-start sm:w-36">
            <RelatedCard
              item={item}
              here={item.key === self}
              entry={mine.get(item.key)}
              canAdd={canAdd}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A poster, its title and a way to add it. `note` replaces the relation and year line. */
export function RelatedCard({
  item,
  here = false,
  entry,
  canAdd,
  note,
  addTo,
  action,
}: {
  item: RelatedItem
  here?: boolean
  entry: LibraryEntry | undefined
  canAdd: boolean
  note?: string
  /** Where the quick-add buttons put the title too, e.g. a collection. */
  addTo?: { name: string; add: (mediaItemId: string) => Promise<unknown> }
  /** Shown in place of the status or quick-add buttons. */
  action?: ReactNode
}) {
  const meta = note ?? [item.relation, item.releaseYear].filter(Boolean).join(' · ')
  return (
    <article className="group/card relative min-w-0">
      <Poster
        media={{ title: item.title, posterUrl: item.posterUrl }}
        sizes="9rem"
        fallbackTitle
        className={cn(
          'ease-out-expo transition-transform duration-300',
          here
            ? 'ring-primary ring-offset-background ring-2 ring-offset-2'
            : 'group-focus-within/card:-translate-y-1 group-hover/card:-translate-y-1',
        )}
      />
      <div className="mt-2.5 space-y-1">
        {here ? (
          <h3 aria-current="page" className="line-clamp-2 min-h-10 text-sm font-medium">
            {item.title}
          </h3>
        ) : (
          <Link
            to={`/title/${item.key}`}
            className="block rounded-sm outline-offset-4 after:absolute after:inset-0 after:content-['']"
          >
            <h3 className="line-clamp-2 min-h-10 text-sm font-medium">{item.title}</h3>
          </Link>
        )}
        {(meta || here) && (
          <p
            className={cn(
              'text-muted-foreground text-xs',
              note ? 'line-clamp-2 min-h-8' : 'truncate',
            )}
          >
            {here ? 'This one' : meta}
          </p>
        )}
        {action ??
          (entry ? (
            <StatusBadge status={entry.status} />
          ) : (
            !here && canAdd && <QuickAdd item={item} addTo={addTo} />
          ))}
      </div>
    </article>
  )
}
