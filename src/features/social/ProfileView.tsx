import { Lock, Repeat2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { UserAvatar } from '@/components/layout/UserMenu'
import { BackdropHero } from '@/components/media/BackdropHero'
import { Poster } from '@/components/media/Poster'
import { PosterCard } from '@/components/media/PosterCard'
import { PosterRail, RailItem } from '@/components/media/PosterRail'
import { TitlePair } from '@/components/media/TitlePair'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { CollectionCard } from '@/features/collections/CollectionCover'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { MediaSummary } from '@/types/media'
import type { ActivityItem, ProfileContent, ProfileEntry } from './audience'
import {
  accentStyle,
  SECTION_LABELS,
  STAT_KEYS,
  STAT_LABELS,
  type ProfileLayout,
  type SectionId,
} from './layout'
import { PersonRow } from './ProfileActions'
import { useFollowList, type ProfileStats } from './queries'

export interface ProfileHeader {
  id: string
  username: string
  display_name: string
  avatar_url: string | null
  banner_url: string | null
  bio: string | null
  profile_visibility: 'private' | 'public'
  accent_theme: string
  followers_count: number | null
  following_count: number | null
}

interface ProfileViewProps {
  header: ProfileHeader
  layout: ProfileLayout
  content: ProfileContent | undefined
  stats: ProfileStats | null | undefined
  activity: ActivityItem[] | undefined
  /** Buttons at the header's end (follow, menu, edit). */
  actions?: ReactNode
  /** Above the header, e.g. the owner's "viewing as" switcher. */
  banner?: ReactNode
  /** Whether follower lists may be opened (the viewer can see the profile). */
  listsOpen?: boolean
  /** Let the header bleed to the top edge on phones (off when something sits above it). */
  flush?: boolean
}

/** A profile, section by section, in the owner's chosen order. */
export function ProfileView({
  header,
  layout,
  content,
  stats,
  activity,
  actions,
  banner,
  listsOpen = true,
  flush = true,
}: ProfileViewProps) {
  const hidden = new Set(layout.hidden)
  const order = layout.sections.filter((id) => id !== 'hero' && !hidden.has(id))
  const rendered = content
    ? order.map((id) => (
        <Section
          key={id}
          id={id}
          content={content}
          stats={stats}
          activity={activity}
          layout={layout}
        />
      ))
    : null

  return (
    <div className="space-y-12" style={accentStyle(header.accent_theme)}>
      {banner}
      <ProfileHero header={header} actions={actions} listsOpen={listsOpen} flush={flush} />
      {content ? (
        rendered
      ) : (
        <div className="space-y-4" role="status" aria-label="Loading profile">
          <Skeleton className="h-6 w-40" />
          <div className="grid grid-cols-3 gap-5 sm:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="aspect-[2/3] rounded-lg" />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function ProfileHero({
  header,
  actions,
  listsOpen = true,
  flush = true,
}: {
  header: ProfileHeader
  actions?: ReactNode
  listsOpen?: boolean
  flush?: boolean
}) {
  const [list, setList] = useState<'followers' | 'following' | null>(null)
  return (
    <header className="space-y-5">
      <BackdropHero
        seed={header.username}
        backdropUrl={header.banner_url}
        className={cn('-mx-4 sm:mx-0 sm:mt-0', flush && '-mt-6')}
      >
        <div className="flex min-h-[16rem] flex-col justify-end gap-5 p-5 sm:min-h-[19rem] sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div className="flex min-w-0 items-end gap-5">
            <UserAvatar
              name={header.display_name}
              src={header.avatar_url}
              className="ring-background size-20 shrink-0 ring-4 sm:size-24"
            />
            <div className="min-w-0 pb-1">
              <h1 className="font-display text-3xl leading-tight [overflow-wrap:anywhere] sm:text-4xl">
                {header.display_name}
              </h1>
              <p className="text-muted-foreground text-sm">
                @{header.username}
                {header.profile_visibility === 'private' && (
                  <span className="ml-2 inline-flex items-center gap-1">
                    <Lock aria-hidden className="size-3" /> Private profile
                  </span>
                )}
              </p>
            </div>
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      </BackdropHero>
      {(header.bio || header.followers_count != null) && (
        <div className="space-y-3">
          {header.bio && (
            <p className="max-w-2xl leading-relaxed whitespace-pre-line">{header.bio}</p>
          )}
          {header.followers_count != null && (
            <p className="text-muted-foreground flex gap-4 text-sm">
              <CountButton
                count={header.followers_count}
                label={header.followers_count === 1 ? 'follower' : 'followers'}
                onClick={listsOpen ? () => setList('followers') : undefined}
              />
              <CountButton
                count={header.following_count ?? 0}
                label="following"
                onClick={listsOpen ? () => setList('following') : undefined}
              />
            </p>
          )}
        </div>
      )}
      {list && (
        <FollowListDialog
          userId={header.id}
          username={header.username}
          list={list}
          onOpenChange={(open) => !open && setList(null)}
        />
      )}
    </header>
  )
}

function CountButton({
  count,
  label,
  onClick,
}: {
  count: number
  label: string
  onClick?: () => void
}) {
  const body = (
    <>
      <span className="text-foreground font-medium tabular-nums">{count}</span> {label}
    </>
  )
  return onClick ? (
    <button type="button" onClick={onClick} className="rounded-sm hover:underline">
      {body}
    </button>
  ) : (
    <span>{body}</span>
  )
}

function FollowListDialog({
  userId,
  username,
  list,
  onOpenChange,
}: {
  userId: string
  username: string
  list: 'followers' | 'following'
  onOpenChange: (open: boolean) => void
}) {
  const query = useFollowList(userId, list)
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{list === 'followers' ? 'Followers' : 'Following'}</DialogTitle>
          <DialogDescription>
            {list === 'followers' ? `People following @${username}` : `People @${username} follows`}
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-1 max-h-[60vh] overflow-y-auto px-1">
          {query.isPending ? (
            <div className="space-y-3 py-2" role="status" aria-label="Loading">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : query.isError ? (
            <p className="text-destructive text-sm">{query.error.message}</p>
          ) : query.data.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">Nobody yet.</p>
          ) : (
            <ul className="divide-y">
              {query.data.map((person) => (
                <PersonRow key={person.id} person={person} />
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ───────────────────────────── Sections ───────────────────────────── */

function Section({
  id,
  content,
  stats,
  activity,
  layout,
}: {
  id: SectionId
  content: ProfileContent
  stats: ProfileStats | null | undefined
  activity: ActivityItem[] | undefined
  layout: ProfileLayout
}) {
  const wall = layout.posterWall
  const byId = new Map(content.entries.map((e) => [e.id, e]))
  switch (id) {
    case 'top10': {
      const top = content.favorites.flatMap((fid) => byId.get(fid) ?? [])
      if (top.length === 0) return null
      return (
        <section aria-labelledby="sec-top10">
          <h2 id="sec-top10" className="font-display mb-5 text-2xl">
            Top {top.length}
          </h2>
          <ol
            className={cn(
              'grid',
              wall
                ? 'grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-10'
                : 'grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-5',
            )}
          >
            {top.map((entry, index) => (
              <li key={entry.id} className="relative">
                <span
                  aria-hidden
                  className="font-display text-foreground absolute -top-3 -left-2 z-10 text-4xl leading-none drop-shadow-[0_2px_6px_oklch(0.1_0.02_50/0.8)]"
                >
                  {index + 1}
                </span>
                <span className="sr-only">Number {index + 1}: </span>
                {wall ? <WallPoster media={entry.media} /> : <PosterCard media={entry.media} />}
              </li>
            ))}
          </ol>
        </section>
      )
    }
    case 'currently_watching':
      return (
        <EntryShelf
          title={SECTION_LABELS.currently_watching}
          entries={content.entries.filter((e) => e.status === 'watching')}
          wall={wall}
          showProgress
        />
      )
    case 'recently_completed':
      return (
        <EntryShelf
          title={SECTION_LABELS.recently_completed}
          entries={content.entries
            .filter((e) => e.status === 'completed')
            .sort((a, b) =>
              (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt),
            )
            .slice(0, 18)}
          wall={wall}
        />
      )
    case 'favourite_anime':
      return (
        <EntryShelf
          title={SECTION_LABELS.favourite_anime}
          entries={content.entries.filter((e) => e.isFavorite && e.media.category === 'anime')}
          wall={wall}
        />
      )
    case 'favourite_movies':
      return (
        <EntryShelf
          title={SECTION_LABELS.favourite_movies}
          entries={content.entries.filter(
            (e) => e.isFavorite && e.media.kind === 'movie' && e.media.category === 'general',
          )}
          wall={wall}
        />
      )
    case 'collections': {
      const shown = content.collections.filter((c) => c.items.length > 0)
      if (shown.length === 0) return null
      return (
        <section aria-labelledby="sec-collections">
          <h2 id="sec-collections" className="font-display mb-5 text-2xl">
            Collections
          </h2>
          <div className="grid grid-cols-1 gap-6 min-[420px]:grid-cols-2 lg:grid-cols-3">
            {shown.map((c) => (
              <CollectionCard key={c.id} collection={c} />
            ))}
          </div>
        </section>
      )
    }
    case 'activity':
      if (!activity || activity.length === 0) return null
      return <ActivityList items={activity} />
    case 'stats':
      if (!stats || Object.keys(stats).length === 0) return null
      return <StatsTiles stats={stats} />
    default:
      return null
  }
}

function EntryShelf({
  title,
  entries,
  wall,
  showProgress = false,
}: {
  title: string
  entries: ProfileEntry[]
  wall: boolean
  showProgress?: boolean
}) {
  if (entries.length === 0) return null
  if (wall) {
    const id = `sec-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    return (
      <section aria-labelledby={id}>
        <h2 id={id} className="font-display mb-5 text-2xl">
          {title}
        </h2>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
          {entries.map((e) => (
            <li key={e.id}>
              <WallPoster media={e.media} />
            </li>
          ))}
        </ul>
      </section>
    )
  }
  return (
    <PosterRail title={title}>
      {entries.map((e) => (
        <RailItem key={e.id}>
          <PosterCard
            media={e.media}
            progress={
              showProgress && e.media.kind === 'series' && e.episode != null
                ? {
                    season: e.season,
                    episode: e.episode,
                    watched: 0,
                    total: e.media.episodeCount ?? null,
                  }
                : null
            }
          />
        </RailItem>
      ))}
    </PosterRail>
  )
}

/** Poster-wall tile: the poster alone, title for screen readers and on hover. */
function WallPoster({ media }: { media: MediaSummary }) {
  return (
    <Link
      to={`/title/${media.id}`}
      title={media.title}
      className="block rounded-lg outline-offset-4 transition-transform duration-300 hover:-translate-y-1"
    >
      <Poster media={media} />
      <span className="sr-only">{media.title}</span>
    </Link>
  )
}

function ActivityList({ items }: { items: ActivityItem[] }) {
  return (
    <section aria-labelledby="sec-activity">
      <h2 id="sec-activity" className="font-display mb-5 text-2xl">
        Recent activity
      </h2>
      <ol className="bg-card divide-y rounded-2xl border">
        {items.map((item) => (
          <li key={item.id} className="relative flex items-center gap-4 p-3 sm:p-4">
            <Poster media={item.media} fallbackTitle={false} className="w-10 shrink-0" />
            <div className="min-w-0 flex-1">
              <Link
                to={`/title/${item.media.id}`}
                className="block rounded-sm outline-offset-4 after:absolute after:inset-0 after:content-['']"
              >
                <TitlePair media={item.media} size="sm" as="h3" truncate />
              </Link>
              <p className="text-muted-foreground mt-0.5 flex items-center gap-1.5 text-xs">
                {item.eventType === 'episode_watch'
                  ? `Watched S${item.season} E${item.episode}`
                  : 'Watched'}
                {item.isRewatch && (
                  <span className="inline-flex items-center gap-1">
                    · <Repeat2 aria-hidden className="size-3" /> rewatch
                  </span>
                )}
              </p>
            </div>
            <time
              dateTime={item.watchedAt}
              className="text-muted-foreground shrink-0 text-xs tabular-nums"
            >
              {formatDate(item.watchedAt)}
            </time>
          </li>
        ))}
      </ol>
    </section>
  )
}

function StatsTiles({ stats }: { stats: ProfileStats }) {
  const keys = STAT_KEYS.filter((k) => stats[k] != null)
  // Nothing watched yet: an all-zero grid says nothing.
  if (keys.every((k) => !stats[k])) return null
  return (
    <section aria-labelledby="sec-stats">
      <h2 id="sec-stats" className="font-display mb-5 text-2xl">
        Statistics
      </h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {keys.map((key) => (
          <div key={key} className="bg-card rounded-2xl border p-4">
            <dt className="text-muted-foreground text-xs">{STAT_LABELS[key]}</dt>
            <dd className="font-display mt-1 text-3xl tabular-nums">
              {(stats[key] ?? 0).toLocaleString('en-GB')}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
