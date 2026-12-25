import { problem } from '@/lib/problem'
import { ArrowDown, ArrowUp, BookMarked, EyeOff, Flag, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { UserAvatar } from '@/components/layout/UserMenu'
import { Poster } from '@/components/media/Poster'
import { PosterCard } from '@/components/media/PosterCard'
import { TitlePair } from '@/components/media/TitlePair'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthProvider'
import { CollectionCover, VisibilityTag } from '@/features/collections/CollectionCover'
import { CollectionDialog } from '@/features/collections/CollectionDialog'
import { CollectionSuggestions } from '@/features/collections/CollectionSuggestions'
import {
  useCollection,
  useDeleteCollection,
  useReorderCollectionItems,
  useToggleCollectionItem,
} from '@/features/collections/queries'
import { useMyLibrary } from '@/features/library/queries'
import { moveItem } from '@/features/social/layout'
import { ReportDialog } from '@/features/social/ProfileActions'
import { EntryPicker } from '@/features/social/ProfileEditor'
import { kindLabel } from '@/lib/format'
import type { Visibility } from '@/types/media'
import { ShelfLoader } from '@/components/feedback/ShelfLoader'

const RANK: Record<Visibility, number> = { private: 0, followers: 1, public: 2 }

export function CollectionPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const query = useCollection(id)
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [adding, setAdding] = useState(false)
  const [reporting, setReporting] = useState(false)
  const remove = useDeleteCollection()
  const toggle = useToggleCollectionItem()
  const reorder = useReorderCollectionItems()
  const navigate = useNavigate()
  const isOwn = !!query.data && query.data.ownerId === user?.id
  const library = useMyLibrary()

  // Titles others can't see here because their library entry is more private than the collection.
  const hiddenFromOthers = useMemo(() => {
    if (!isOwn || !query.data || !library.data) return 0
    const rank = RANK[query.data.visibility]
    const byMedia = new Map(library.data.map((e) => [e.row.media_item_id, e.visibility]))
    return query.data.items.filter((item) => {
      const v = byMedia.get(item.mediaItemId)
      return v !== undefined && RANK[v] < rank
    }).length
  }, [isOwn, query.data, library.data])

  if (query.isPending) {
    return <ShelfLoader label="Opening the collection…" />
  }
  if (query.isError)
    return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
  const collection = query.data
  if (!collection) {
    return (
      <EmptyState icon={BookMarked} title="Collection not found">
        It doesn’t exist, or it isn’t shared with you.
      </EmptyState>
    )
  }

  const cid = collection.id
  const ids = collection.items.map((i) => i.mediaItemId)
  const inCollection = new Set(ids)

  function move(index: number, step: -1 | 1) {
    reorder.mutate(
      { collectionId: cid, mediaIds: moveItem(ids, index, step) },
      { onError: (e) => toast.error('Couldn’t reorder', { description: problem(e) }) },
    )
  }

  function removeItem(mediaItemId: string, title: string) {
    toggle.mutate(
      { collectionId: cid, mediaItemId, add: false },
      {
        onSuccess: () => toast.success(`Removed “${title}”`),
        onError: (e) => toast.error('Couldn’t remove it', { description: problem(e) }),
      },
    )
  }

  return (
    <div className="space-y-10">
      <header className="grid gap-6 md:grid-cols-[minmax(0,22rem)_1fr] md:items-end">
        <CollectionCover collection={collection} />
        <div className="min-w-0 space-y-3">
          <p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
            {isOwn ? (
              <Link to="/collections" className="hover:underline">
                Your collections
              </Link>
            ) : collection.owner ? (
              <Link
                to={`/profile/${collection.owner.username}`}
                className="inline-flex items-center gap-2 hover:underline"
              >
                <UserAvatar
                  name={collection.owner.display_name}
                  src={collection.owner.avatar_url}
                  className="size-6"
                />
                {collection.owner.display_name}
              </Link>
            ) : null}
            <span aria-hidden>·</span>
            <VisibilityTag visibility={collection.visibility} />
          </p>
          <h1 className="font-display text-4xl leading-tight [overflow-wrap:anywhere] sm:text-5xl">
            {collection.emoji && <span className="mr-2">{collection.emoji}</span>}
            {collection.name}
          </h1>
          {collection.description && (
            <p className="text-muted-foreground max-w-2xl leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">
              {collection.description}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {isOwn ? (
              <>
                <Button onClick={() => setAdding(true)}>
                  <Plus data-icon="inline-start" aria-hidden />
                  Add titles
                </Button>
                <Button variant="outline" onClick={() => setEditing(true)}>
                  <Pencil data-icon="inline-start" aria-hidden />
                  Edit
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
                  <Trash2 data-icon="inline-start" aria-hidden />
                  Delete
                </Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => setReporting(true)}>
                <Flag data-icon="inline-start" aria-hidden />
                Report
              </Button>
            )}
          </div>
        </div>
      </header>

      {isOwn && hiddenFromOthers > 0 && (
        <p className="bg-card text-muted-foreground flex items-start gap-2 rounded-2xl p-4 text-sm">
          <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0" />
          {hiddenFromOthers === 1 ? '1 title is' : `${hiddenFromOthers} titles are`} hidden from
          others because{' '}
          {hiddenFromOthers === 1 ? 'its library entry is' : 'their library entries are'} more
          private than this collection.
        </p>
      )}

      {collection.items.length > 0 && <h2 className="sr-only">Titles</h2>}
      {collection.items.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title={isOwn ? 'Nothing in here yet' : 'Nothing shared here yet'}
          action={
            isOwn ? (
              <Button onClick={() => setAdding(true)}>
                <Plus data-icon="inline-start" aria-hidden />
                Add titles
              </Button>
            ) : undefined
          }
        >
          {isOwn
            ? 'Add titles from your library, or take some of the suggestions below.'
            : undefined}
        </EmptyState>
      ) : isOwn ? (
        <ol className="bg-card divide-border/60 divide-y rounded-2xl">
          {collection.items.map((item, index) => (
            <li key={item.mediaItemId} className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
              <span className="text-muted-foreground w-6 text-center text-sm tabular-nums">
                {index + 1}
              </span>
              <Poster
                media={item.media}
                fallbackTitle={false}
                className="w-10 shrink-0 rounded-md"
              />
              <div className="min-w-0 flex-1">
                <Link to={`/title/${item.media.id}`} className="block rounded-sm hover:underline">
                  <TitlePair media={item.media} size="sm" truncate />
                </Link>
                <p className="text-muted-foreground text-xs">
                  {[item.media.releaseYear, kindLabel(item.media)].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="flex items-center">
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={index === 0 || reorder.isPending}
                  onClick={() => move(index, -1)}
                  aria-label={`Move ${item.media.title} up`}
                >
                  <ArrowUp aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={index === collection.items.length - 1 || reorder.isPending}
                  onClick={() => move(index, 1)}
                  aria-label={`Move ${item.media.title} down`}
                >
                  <ArrowDown aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={toggle.isPending}
                  onClick={() => removeItem(item.mediaItemId, item.media.title)}
                  aria-label={`Remove ${item.media.title} from this collection`}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <ol className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {collection.items.map((item) => (
            <li key={item.mediaItemId}>
              <PosterCard media={item.media} />
            </li>
          ))}
        </ol>
      )}

      {isOwn && library.data && (
        <CollectionSuggestions collection={collection} library={library.data} />
      )}

      {editing && (
        <CollectionDialog
          open
          onOpenChange={(o) => !o && setEditing(false)}
          collection={collection}
        />
      )}
      {adding && (
        <EntryPicker
          title={`Add to “${collection.name}”`}
          description="Pick titles from your library. The list stays open so you can add several."
          entries={(library.data ?? []).filter((e) => !inCollection.has(e.row.media_item_id))}
          onPick={(entry) =>
            toggle.mutate(
              { collectionId: collection.id, mediaItemId: entry.row.media_item_id, add: true },
              {
                onSuccess: () => toast.success(`Added “${entry.media.title}”`),
                onError: (e) => toast.error('Couldn’t add it', { description: problem(e) }),
              },
            )
          }
          onClose={() => setAdding(false)}
        />
      )}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete “${collection.name}”?`}
        description="The collection goes; the titles stay in your library."
        confirmLabel="Delete collection"
        onConfirm={() =>
          remove.mutate(collection.id, {
            onSuccess: () => {
              toast.success('Collection deleted')
              void navigate('/collections')
            },
            onError: (e) => toast.error('Couldn’t delete it', { description: problem(e) }),
          })
        }
      />
      {!isOwn && (
        <ReportDialog
          open={reporting}
          onOpenChange={setReporting}
          target={{
            userId: collection.ownerId,
            contentType: 'collection',
            contentId: collection.id,
          }}
          username={collection.owner?.username ?? 'this user'}
        />
      )}
    </div>
  )
}
