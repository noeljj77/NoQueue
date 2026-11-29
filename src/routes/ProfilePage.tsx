import { Ban, Eye, Lock, Pencil, UserRoundX } from 'lucide-react'
import { lazy, useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { NotConnected } from '@/components/feedback/NotConnected'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useAuth } from '@/features/auth/AuthProvider'
import { activitySeenBy, asSeenBy, type Audience } from '@/features/social/audience'
import { readLayout, STAT_KEYS } from '@/features/social/layout'
import { FollowButton, ProfileMenu } from '@/features/social/ProfileActions'
import { ProfileHero, ProfileView, type ProfileHeader } from '@/features/social/ProfileView'
import {
  useProfileActivity,
  useProfileCard,
  useProfileContent,
  useProfileStats,
  useUnblock,
  type ProfileCard,
  type ProfileStats,
} from '@/features/social/queries'

// The sample screen exists only in development builds.
const SampleProfile = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('@/dev/SampleProfile')).SampleProfile }))
  : NotConnected

export function ProfilePage() {
  const { configured } = useAuth()
  return configured ? <AccountProfile /> : <SampleProfile />
}

function headerFrom(card: ProfileCard): ProfileHeader {
  return {
    id: card.id,
    username: card.username,
    display_name: card.display_name,
    avatar_url: card.avatar_url,
    banner_url: card.banner_url,
    bio: card.bio,
    profile_visibility: card.profile_visibility,
    accent_theme: card.accent_theme,
    followers_count: card.followers_count,
    following_count: card.following_count,
  }
}

/** Signed in: the profile as the database lets this viewer see it. */
function AccountProfile() {
  const { username = '' } = useParams()
  const card = useProfileCard(username)

  if (card.isPending) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading profile">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    )
  }
  if (card.isError) {
    return <ErrorState message={card.error.message} onRetry={() => void card.refetch()} />
  }
  if (!card.data) {
    return (
      <EmptyState icon={UserRoundX} title="Profile not found">
        There’s no profile called @{username}, or it isn’t available to you.
      </EmptyState>
    )
  }
  if (card.data.is_self) return <OwnProfile card={card.data} />
  if (card.data.i_blocked) return <BlockedProfile card={card.data} />
  if (!card.data.can_view) return <PrivateProfile card={card.data} />
  return <OtherProfile card={card.data} />
}

function OtherProfile({ card }: { card: ProfileCard }) {
  const content = useProfileContent(card.id)
  const stats = useProfileStats(card.id, card.show_stats)
  const activity = useProfileActivity(card.id, card.show_activity)

  if (content.isError)
    return <ErrorState message={content.error.message} onRetry={() => void content.refetch()} />

  return (
    <ProfileView
      header={headerFrom(card)}
      layout={readLayout(card.profile_layout)}
      content={content.data}
      stats={card.show_stats ? stats.data : null}
      activity={card.show_activity ? activity.data : undefined}
      actions={
        <>
          <FollowButton person={card} status={card.follow_status} />
          <ProfileMenu person={card} followsMe={card.follows_me} blocked={false} />
        </>
      }
    />
  )
}

/** A private profile the viewer doesn't follow: the card and a request button. */
function PrivateProfile({ card, preview = false }: { card: ProfileCard; preview?: boolean }) {
  return (
    <div className="space-y-10">
      <ProfileHero
        header={{ ...headerFrom(card), banner_url: null, bio: null, followers_count: null }}
        listsOpen={false}
        flush={!preview}
        actions={
          preview ? undefined : (
            <>
              <FollowButton person={card} status={card.follow_status} />
              <ProfileMenu person={card} followsMe={card.follows_me} blocked={false} />
            </>
          )
        }
      />
      <EmptyState icon={Lock} title="This profile is private">
        {card.follow_status === 'pending'
          ? `Your request is waiting for @${card.username} to accept.`
          : `Follow @${card.username} to see what they share with followers.`}
      </EmptyState>
    </div>
  )
}

function BlockedProfile({ card }: { card: ProfileCard }) {
  const unblock = useUnblock()
  return (
    <div className="space-y-10">
      <ProfileHero
        header={{ ...headerFrom(card), banner_url: null, bio: null, followers_count: null }}
        listsOpen={false}
      />
      <EmptyState
        icon={Ban}
        title={`You blocked @${card.username}`}
        action={
          <Button
            variant="outline"
            disabled={unblock.isPending}
            onClick={() =>
              unblock.mutate(card.id, {
                onSuccess: () => toast.success(`Unblocked @${card.username}`),
                onError: (e) => toast.error('Couldn’t unblock', { description: e.message }),
              })
            }
          >
            Unblock
          </Button>
        }
      >
        Neither of you can see the other’s profile or shared titles while they’re blocked.
      </EmptyState>
    </div>
  )
}

const AUDIENCES: { value: Audience; label: string }[] = [
  { value: 'owner', label: 'You' },
  { value: 'follower', label: 'Followers' },
  { value: 'visitor', label: 'Everyone else' },
]

/** The owner's profile, with a "view as" switch that applies the privacy rules locally. */
function OwnProfile({ card }: { card: ProfileCard }) {
  const [params, setParams] = useSearchParams()
  const raw = params.get('as')
  const audience: Audience = raw === 'follower' || raw === 'visitor' ? raw : 'owner'
  const content = useProfileContent(card.id)
  const stats = useProfileStats(card.id, true)
  const activity = useProfileActivity(card.id, true)
  const layout = readLayout(card.profile_layout)

  const showStats = card.show_stats
  const showActivity = card.show_activity

  const seen = useMemo(
    () => (content.data ? asSeenBy(content.data, audience, card.profile_visibility) : undefined),
    [content.data, audience, card.profile_visibility],
  )
  const seenActivity = activity.data
    ? activitySeenBy(activity.data, audience, card.profile_visibility, showActivity)
    : undefined
  let seenStats: ProfileStats | null | undefined = stats.data
  if (audience !== 'owner' && stats.data) {
    seenStats = showStats
      ? Object.fromEntries(
          STAT_KEYS.filter((k) => layout.stats.includes(k)).map((k) => [k, stats.data?.[k] ?? 0]),
        )
      : null
  }

  const switcher = (
    <div className="bg-card flex flex-col gap-3 rounded-2xl border p-3 sm:flex-row sm:items-center sm:justify-between sm:pl-4">
      <p className="text-muted-foreground flex items-center gap-2 text-sm">
        <Eye aria-hidden className="size-4" />
        {audience === 'owner'
          ? 'You see everything, including private titles.'
          : audience === 'follower'
            ? 'Previewing what your followers see.'
            : card.profile_visibility === 'private'
              ? 'Previewing what non-followers see of your private profile.'
              : 'Previewing what anyone signed in sees.'}
      </p>
      <ToggleGroup
        type="single"
        aria-label="View profile as"
        value={audience}
        onValueChange={(next) => {
          if (!next) return
          setParams(next === 'owner' ? {} : { as: next }, { replace: true })
        }}
        className="bg-secondary flex-wrap rounded-xl p-1"
      >
        {AUDIENCES.map((a) => (
          <ToggleGroupItem
            key={a.value}
            value={a.value}
            className="data-[state=on]:bg-background data-[state=on]:text-foreground h-8 rounded-lg px-3 text-sm data-[state=on]:shadow-sm"
          >
            {a.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )

  if (content.isError)
    return <ErrorState message={content.error.message} onRetry={() => void content.refetch()} />

  if (audience === 'visitor' && card.profile_visibility === 'private') {
    return (
      <div className="space-y-6">
        {switcher}
        <PrivateProfile card={card} preview />
      </div>
    )
  }

  const empty =
    seen && seen.entries.length === 0 && seen.collections.length === 0 && audience === 'owner'

  return (
    <div className="space-y-6">
      {switcher}
      <ProfileView
        header={headerFrom(card)}
        layout={layout}
        content={seen}
        stats={seenStats}
        activity={seenActivity}
        flush={false}
        actions={
          <Button asChild variant="outline">
            <Link to="/settings/profile">
              <Pencil data-icon="inline-start" aria-hidden />
              Customise
            </Link>
          </Button>
        }
      />
      {empty && (
        <EmptyState
          icon={Pencil}
          title="Your shelves are empty"
          action={
            <Button asChild>
              <Link to="/search">Find a title</Link>
            </Button>
          }
        >
          Your Top 10, what you’re watching and what you’ve finished appear here once you add
          titles. Others only see entries you mark Public or Followers.
        </EmptyState>
      )}
    </div>
  )
}
