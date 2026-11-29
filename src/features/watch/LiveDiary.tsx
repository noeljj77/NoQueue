import {
  Ellipsis,
  History,
  LoaderCircle,
  Pencil,
  RotateCcw,
  Search,
  SearchX,
  Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { FilterBar, FilterField, type FilterChip } from '@/components/filters/FilterBar'
import { Poster } from '@/components/media/Poster'
import { TitlePair } from '@/components/media/TitlePair'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { filterOptions } from '@/features/library/libraryFilters'
import { titleRouteId, useMyLibrary } from '@/features/library/queries'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { formatDate, formatTime, kindLabel, languageName } from '@/lib/format'
import { useDeleteWatch, useDiary, type DiaryFilters, type DiaryRow } from './queries'
import { WatchDialog } from './WatchDialog'

const KIND_LABELS = { all: 'All types', movie: 'Films', series: 'Series', anime: 'Anime' }
const DATE = /^\d{4}-\d{2}-\d{2}$/
const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
const dayFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

type Patch = Partial<Record<'q' | 'from' | 'to' | 'kind' | 'lang', string | undefined>>

function readFilters(params: URLSearchParams): DiaryFilters {
  const kind = params.get('kind')
  const from = params.get('from')
  const to = params.get('to')
  return {
    query: params.get('q') ?? '',
    kind: kind === 'movie' || kind === 'series' || kind === 'anime' ? kind : 'all',
    language: params.get('lang') ?? undefined,
    from: from && DATE.test(from) ? from : undefined,
    to: to && DATE.test(to) ? to : undefined,
  }
}

function episodeLabel(row: DiaryRow) {
  if (row.event_type === 'movie_watch') return 'Film'
  return row.season_number === 0
    ? `Special ${row.episode_number}`
    : `S${row.season_number} · E${row.episode_number}`
}

function DiaryEntry({
  row,
  onEdit,
  onDelete,
}: {
  row: DiaryRow
  onEdit: () => void
  onDelete: () => void
}) {
  const media = row.library_entries.media_items
  const summary = {
    title: media.title,
    originalTitle: media.original_title,
    originalLanguage: media.original_language,
  }
  return (
    <li className="group/row hover:bg-accent/60 relative grid grid-cols-[3rem_1fr_auto] items-center gap-4 rounded-xl py-2.5 pr-1 pl-3 transition-colors">
      <Poster
        media={{ ...summary, posterUrl: media.poster_url }}
        fallbackTitle={false}
        className="rounded-md shadow-none"
      />
      <div className="min-w-0 space-y-1">
        <Link
          to={`/title/${titleRouteId(media)}`}
          className="block rounded-sm after:absolute after:inset-0 after:content-['']"
        >
          <TitlePair media={summary} size="sm" as="h3" truncate />
        </Link>
        <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs tabular-nums">
          <span className="text-foreground font-medium">{episodeLabel(row)}</span>
          <span>{formatTime(row.watched_at)}</span>
          <span>{kindLabel(media)}</span>
          {row.is_rewatch && (
            <span className="inline-flex items-center gap-1">
              <RotateCcw aria-hidden className="size-3" />
              Rewatch
            </span>
          )}
        </p>
        {row.note && <p className="text-muted-foreground truncate text-xs">{row.note}</p>}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`More for ${media.title}, ${episodeLabel(row)}`}
          className="hover:bg-muted relative z-10 grid size-11 place-items-center rounded-full"
        >
          <Ellipsis aria-hidden className="text-muted-foreground size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onEdit}>
            <Pencil aria-hidden />
            Edit date or note
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2 aria-hidden />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}

/** Groups rows by month, then day, in the viewer's time zone. */
function groupByDay(rows: DiaryRow[]) {
  const months: { label: string; days: { label: string; rows: DiaryRow[] }[] }[] = []
  for (const row of rows) {
    const date = new Date(row.watched_at)
    const month = monthFormat.format(date)
    const day = dayFormat.format(date)
    let m = months.at(-1)
    if (!m || m.label !== month) months.push((m = { label: month, days: [] }))
    let d = m.days.at(-1)
    if (!d || d.label !== day) m.days.push((d = { label: day, rows: [] }))
    d.rows.push(row)
  }
  return months
}

/** Every logged viewing, newest first, with filters, editing and deletion. */
export function LiveDiary() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const [input, setInput] = useState(filters.query)
  const query = useDebouncedValue(input.trim(), 300)
  const diary = useDiary({ ...filters, query })
  const library = useMyLibrary()
  const remove = useDeleteWatch()
  const [editing, setEditing] = useState<DiaryRow | null>(null)
  const [deleting, setDeleting] = useState<DiaryRow | null>(null)

  function patch(changes: Patch) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }

  useEffect(() => patch({ q: query || undefined }), [query]) // eslint-disable-line react-hooks/exhaustive-deps

  const clear = () => {
    setInput('')
    patch({ q: undefined, from: undefined, to: undefined, kind: undefined, lang: undefined })
  }

  const chips: FilterChip[] = []
  const chip = (key: string, label: string, p: Patch) =>
    chips.push({ key, label, onRemove: () => patch(p) })
  if (filters.from) chip('from', `From ${formatDate(filters.from)}`, { from: undefined })
  if (filters.to) chip('to', `Until ${formatDate(filters.to)}`, { to: undefined })
  if (filters.kind !== 'all') chip('kind', KIND_LABELS[filters.kind], { kind: undefined })
  if (filters.language)
    chip('lang', languageName(filters.language) ?? filters.language, { lang: undefined })
  const filtered = chips.length > 0 || query !== ''

  const rows = diary.data?.pages.flat() ?? []
  const languages = filterOptions(library.data ?? []).languages

  let body
  if (diary.isPending) {
    body = (
      <div className="space-y-3" aria-label="Loading your diary">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    )
  } else if (diary.isError && rows.length === 0) {
    body = <ErrorState message={diary.error.message} onRetry={() => void diary.refetch()} />
  } else if (rows.length === 0) {
    body = filtered ? (
      <EmptyState
        icon={SearchX}
        title="Nothing matches"
        action={
          <Button variant="outline" onClick={clear}>
            Clear filters
          </Button>
        }
      >
        No logged watches match these filters.
      </EmptyState>
    ) : (
      <EmptyState
        icon={History}
        title="No watches logged yet"
        action={
          <Button asChild>
            <Link to="/library">Open your library</Link>
          </Button>
        }
      >
        Tick off episodes or log a film watch from any title in your library. Every viewing lands
        here, newest first, with rewatches marked.
      </EmptyState>
    )
  } else {
    body = (
      <>
        <div className="space-y-10">
          {groupByDay(rows).map((month) => (
            <section key={month.label} aria-label={month.label} className="space-y-4">
              <h2 className="font-display text-2xl">{month.label}</h2>
              {month.days.map((day) => (
                <div key={day.label} className="grid gap-2 sm:grid-cols-[7rem_1fr] sm:gap-4">
                  <h3 className="text-muted-foreground pt-1 text-sm tabular-nums sm:pt-5">
                    {day.label}
                  </h3>
                  <ul className="-mx-3 sm:mx-0">
                    {day.rows.map((row) => (
                      <DiaryEntry
                        key={row.id}
                        row={row}
                        onEdit={() => setEditing(row)}
                        onDelete={() => setDeleting(row)}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ))}
        </div>
        {diary.hasNextPage && (
          <div className="mt-10 flex justify-center">
            <Button
              variant="outline"
              size="lg"
              onClick={() => void diary.fetchNextPage()}
              disabled={diary.isFetchingNextPage}
            >
              {diary.isFetchingNextPage && (
                <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
              )}
              Load older watches
            </Button>
          </div>
        )}
      </>
    )
  }

  return (
    <div className="space-y-8">
      <h1 className="font-display text-4xl sm:text-5xl">Diary</h1>

      <FilterBar
        title="Diary filters"
        description="Narrow your watch history by date, type or language."
        collapsed
        chips={chips}
        onClear={clear}
        leading={
          <div role="search" aria-label="Your diary" className="relative w-full sm:w-80">
            <label htmlFor="diary-search" className="sr-only">
              Search your diary by title
            </label>
            <Search
              aria-hidden
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
            />
            <input
              id="diary-search"
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search by title"
              autoComplete="off"
              className="border-input bg-card placeholder:text-muted-foreground focus:border-ring focus:ring-ring/25 h-11 w-full rounded-xl border pr-3 pl-10 text-sm focus:ring-3 focus:outline-none"
            />
          </div>
        }
        fields={
          <>
            <FilterField label="From">
              {(id) => (
                <Input
                  id={id}
                  type="date"
                  value={filters.from ?? ''}
                  max={filters.to}
                  onChange={(e) => patch({ from: e.target.value || undefined })}
                />
              )}
            </FilterField>
            <FilterField label="Until">
              {(id) => (
                <Input
                  id={id}
                  type="date"
                  value={filters.to ?? ''}
                  min={filters.from}
                  onChange={(e) => patch({ to: e.target.value || undefined })}
                />
              )}
            </FilterField>
            <FilterField label="Type">
              {(id) => (
                <NativeSelect
                  id={id}
                  value={filters.kind}
                  onChange={(e) =>
                    patch({ kind: e.target.value === 'all' ? undefined : e.target.value })
                  }
                >
                  {Object.entries(KIND_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </FilterField>
            <FilterField label="Original language">
              {(id) => (
                <NativeSelect
                  id={id}
                  value={filters.language ?? ''}
                  onChange={(e) => patch({ lang: e.target.value || undefined })}
                >
                  <option value="">Any language</option>
                  {languages.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </FilterField>
          </>
        }
      />

      <section aria-label="Watch history" aria-busy={diary.isFetching}>
        {body}
      </section>

      {editing && (
        <WatchDialog
          key={editing.id}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          title={editing.library_entries.media_items.title}
          mode={{
            type: 'edit',
            id: editing.id,
            watchedAt: editing.watched_at,
            note: editing.note,
            label: episodeLabel(editing),
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title="Delete this watch?"
          description={`${deleting.library_entries.media_items.title} · ${episodeLabel(deleting)} will be removed from your diary${deleting.event_type === 'episode_watch' ? ', and the episode unmarked if this was its only viewing' : ''}. This can’t be undone.`}
          confirmLabel="Delete watch"
          onConfirm={() =>
            remove.mutate(deleting.id, {
              onSuccess: () => toast.success('Watch deleted'),
              onError: (error) => toast.error('Couldn’t delete it', { description: error.message }),
            })
          }
        />
      )}
    </div>
  )
}
