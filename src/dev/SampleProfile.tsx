import { Pencil, UserRoundX } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { SampleDataNote } from '@/components/feedback/SampleDataNote'
import { UserAvatar } from '@/components/layout/UserMenu'
import { BackdropHero } from '@/components/media/BackdropHero'
import { PosterCard } from '@/components/media/PosterCard'
import { PosterRail, RailItem } from '@/components/media/PosterRail'
import { Button } from '@/components/ui/button'
import { sampleLibrary, sampleProfile } from '@/dev/fixtures'
import { usePreferences } from '@/features/preferences/usePreferences'
import { languageName } from '@/lib/format'

/** Sample-preview mode (no Supabase configured). */
export function SampleProfile() {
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
