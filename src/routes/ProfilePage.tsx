import { Lock, Pencil, Search, UserRoundX } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { SampleDataNote } from '@/components/feedback/SampleDataNote'
import { UserAvatar } from '@/components/layout/UserMenu'
import { BackdropHero } from '@/components/media/BackdropHero'
import { PosterCard } from '@/components/media/PosterCard'
import { PosterRail, RailItem } from '@/components/media/PosterRail'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { sampleLibrary, sampleProfile } from '@/dev/fixtures'
import { useProfileByUsername } from '@/features/account/profileQueries'
import { useAuth } from '@/features/auth/AuthProvider'
import { usePreferences } from '@/features/preferences/usePreferences'
import { languageName } from '@/lib/format'

export function ProfilePage() {
  const { configured } = useAuth()
  return configured ? <AccountProfile /> : <SampleProfile />
}

/** Signed-in: the real profile, as Row Level Security lets this viewer see it. */
function AccountProfile() {
  const { username = '' } = useParams()
  const { user } = useAuth()
  const query = useProfileByUsername(username)

  if (query.isPending) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading profile">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    )
  }
  if (query.isError) {
    return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
  }
  const profile = query.data
  if (!profile) {
    return (
      <EmptyState icon={UserRoundX} title="Profile not found">
        There’s no profile called @{username}, or it isn’t shared with you.
      </EmptyState>
    )
  }
  const isOwn = profile.id === user?.id

  return (
    <div className="space-y-12">
      <BackdropHero
        seed={profile.username}
        backdropUrl={profile.banner_url}
        className="-mx-4 -mt-6 sm:mx-0 sm:mt-0"
      >
        <div className="flex min-h-[16rem] flex-col justify-end gap-5 p-5 sm:min-h-[19rem] sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div className="flex items-end gap-5">
            <UserAvatar
              name={profile.display_name}
              src={profile.avatar_url}
              className="ring-background size-20 ring-4 sm:size-24"
            />
            <div className="min-w-0 pb-1">
              <h1 className="font-display text-3xl leading-tight sm:text-4xl">
                {profile.display_name}
              </h1>
              <p className="text-muted-foreground text-sm">
                @{profile.username}
                {profile.profile_visibility === 'private' && (
                  <span className="ml-2 inline-flex items-center gap-1">
                    <Lock aria-hidden className="size-3" /> Private profile
                  </span>
                )}
              </p>
            </div>
          </div>
          {isOwn && (
            <Button asChild variant="outline" className="self-start sm:self-auto">
              <Link to="/settings">
                <Pencil data-icon="inline-start" aria-hidden />
                Edit settings
              </Link>
            </Button>
          )}
        </div>
      </BackdropHero>
      {profile.bio && <p className="max-w-2xl leading-relaxed">{profile.bio}</p>}
      <EmptyState
        icon={Search}
        title={isOwn ? 'Your shelves are empty' : 'Nothing shared yet'}
        action={
          isOwn ? (
            <Button asChild>
              <Link to="/search">Find a title</Link>
            </Button>
          ) : undefined
        }
      >
        {isOwn
          ? 'Your Top 10, what you’re watching and what you’ve finished appear here once you add titles. Entries you mark Public or Followers are the only ones others see.'
          : 'Titles this person shares with you will appear here.'}
      </EmptyState>
    </div>
  )
}

/** Sample-preview mode (no Supabase configured). */
function SampleProfile() {
  const { username } = useParams()
  const [preferences] = usePreferences()

  if (username !== sampleProfile.username) {
    return (
      <EmptyState icon={UserRoundX} title="Profile not found">
        There’s no profile called @{username}, or it isn’t shared with you.
      </EmptyState>
    )
  }

  const profile = sampleProfile
  // A profile only ever shows entries the owner made public.
  const visible = sampleLibrary.filter((entry) => entry.visibility === 'public')
  const favourites = visible.filter((entry) => entry.isFavorite).slice(0, 10)
  const watching = visible.filter((entry) => entry.status === 'watching')
  const completed = visible.filter((entry) => entry.status === 'completed')
  const languages = [...new Set(visible.map((e) => languageName(e.media.originalLanguage)))]
    .filter(Boolean)
    .join(', ')

  return (
    <div className="space-y-12">
      <BackdropHero seed={profile.username} className="-mx-4 -mt-6 sm:mx-0 sm:mt-0">
        <div className="flex min-h-[16rem] flex-col justify-end gap-5 p-5 sm:min-h-[19rem] sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div className="flex items-end gap-5">
            <UserAvatar
              name={profile.displayName}
              className="ring-background size-20 ring-4 sm:size-24"
            />
            <div className="min-w-0 pb-1">
              <h1 className="font-display text-3xl leading-tight sm:text-4xl">
                {profile.displayName}
              </h1>
              <p className="text-muted-foreground text-sm">@{profile.username}</p>
            </div>
          </div>
          <Button asChild variant="outline" className="self-start sm:self-auto">
            <Link to="/settings">
              <Pencil data-icon="inline-start" aria-hidden />
              Edit profile
            </Link>
          </Button>
        </div>
      </BackdropHero>

      <div className="space-y-4">
        <p className="max-w-2xl leading-relaxed">{profile.bio}</p>
        <p className="text-muted-foreground text-sm">
          <span className="text-foreground tabular-nums">{completed.length}</span> finished ·{' '}
          <span className="text-foreground tabular-nums">{watching.length}</span> watching
          {languages && <> · watches in {languages}</>}
        </p>
        <SampleDataNote what="Sample profile — shows only entries marked Public." />
      </div>

      {favourites.length > 0 && (
        <section aria-labelledby="top-heading">
          <h2 id="top-heading" className="font-display mb-5 text-2xl">
            Top {favourites.length}
          </h2>
          <ol className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-5">
            {favourites.map((entry, index) => (
              <li key={entry.id} className="relative">
                <span
                  aria-hidden
                  className="font-display text-foreground absolute -top-3 -left-2 z-10 text-4xl leading-none drop-shadow-[0_2px_6px_oklch(0.1_0.02_50/0.8)]"
                >
                  {index + 1}
                </span>
                <span className="sr-only">Number {index + 1}: </span>
                <PosterCard
                  media={entry.media}
                  rating={preferences.ratingsEnabled ? entry.rating : null}
                />
              </li>
            ))}
          </ol>
        </section>
      )}

      {watching.length > 0 && (
        <PosterRail title="Currently watching">
          {watching.map((entry) => (
            <RailItem key={entry.id}>
              <PosterCard media={entry.media} progress={entry.progress} />
            </RailItem>
          ))}
        </PosterRail>
      )}

      {completed.length > 0 && (
        <PosterRail title="Recently finished">
          {completed.map((entry) => (
            <RailItem key={entry.id}>
              <PosterCard media={entry.media} />
            </RailItem>
          ))}
        </PosterRail>
      )}
    </div>
  )
}
