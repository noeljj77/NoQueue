import { ArrowRight, Library, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { SampleDataNote } from '@/components/feedback/SampleDataNote'
import { Poster } from '@/components/media/Poster'
import { PosterCard } from '@/components/media/PosterCard'
import { ProgressFilament } from '@/components/media/ProgressFilament'
import { TitlePair } from '@/components/media/TitlePair'
import { Button } from '@/components/ui/button'
import { sampleLibrary, sampleTrending } from '@/dev/fixtures'
import { useIdentity } from '@/features/account/useIdentity'
import { kindLabel, languageName } from '@/lib/format'
import type { LibraryEntrySummary, MediaSummary } from '@/types/media'

function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 5) return 'Still up'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function DashboardPage() {
  const identity = useIdentity()
  const [library, setLibrary] = useState(sampleLibrary)
  const watching = library.filter((entry) => entry.status === 'watching')
  const recent = [...library]
    .filter((entry) => entry.status !== 'watching')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 8)

  function logNextEpisode(entry: LibraryEntrySummary) {
    const progress = entry.progress
    if (!progress) return
    if (progress.total != null && progress.watched >= progress.total) return
    setLibrary((current) =>
      current.map((item) =>
        item.id === entry.id && item.progress
          ? {
              ...item,
              progress: {
                ...item.progress,
                episode: (item.progress.episode ?? 0) + 1,
                watched: item.progress.watched + 1,
              },
            }
          : item,
      ),
    )
    toast.success(`Logged ${entry.media.title}, episode ${(progress.episode ?? 0) + 1}`, {
      description: 'Sample data — nothing is saved yet.',
    })
  }

  const counts = {
    watching: watching.length,
    completed: library.filter((entry) => entry.status === 'completed').length,
    planned: library.filter((entry) => entry.status === 'planned').length,
  }

  return (
    <div className="space-y-9 sm:space-y-14">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-4xl leading-tight sm:text-5xl">
            {greeting()}
            {identity ? <>, {identity.displayName.split(' ')[0]}</> : null}.
          </h1>
          <p className="text-muted-foreground mt-2">
            <span className="text-foreground tabular-nums">{counts.watching}</span> in progress ·{' '}
            <span className="text-foreground tabular-nums">{counts.completed}</span> finished ·{' '}
            <span className="text-foreground tabular-nums">{counts.planned}</span> planned
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/search">
              <Search data-icon="inline-start" aria-hidden />
              Find a title
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/library?status=watching">
              <Library data-icon="inline-start" aria-hidden />
              Update progress
            </Link>
          </Button>
        </div>
      </header>

      <SampleDataNote
        what={
          identity && !identity.isSample
            ? 'Sample titles — adding real titles arrives with the catalogue.'
            : undefined
        }
      />

      <section aria-labelledby="continue-heading">
        <h2 id="continue-heading" className="font-display mb-5 text-2xl">
          Continue watching
        </h2>
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {watching.map((entry) => (
            <li key={entry.id}>
              <ContinueCard entry={entry} onNext={() => logNextEpisode(entry)} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="recent-heading">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 id="recent-heading" className="font-display text-2xl">
            Recently in your diary
          </h2>
          <Link
            to="/history"
            className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1 text-sm"
          >
            Diary <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        </div>
        {/* Whole cards only: the row count follows the width, nothing is cut off. */}
        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-6 [&>li:nth-child(n+5)]:hidden sm:[&>li:nth-child(n+5)]:block sm:[&>li:nth-child(n+7)]:hidden">
          {recent.slice(0, 6).map((entry) => (
            <li key={entry.id}>
              <PosterCard media={entry.media} status={entry.status} isFavorite={entry.isFavorite} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="popular-heading">
        <h2 id="popular-heading" className="font-display mb-3 text-2xl">
          Popular this week
        </h2>
        <ol className="grid gap-x-8 sm:grid-cols-2">
          {sampleTrending.slice(0, 6).map((media, index) => (
            <li key={media.id}>
              <PopularRow media={media} rank={index + 1} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function PopularRow({ media, rank }: { media: MediaSummary; rank: number }) {
  const meta = [media.releaseYear, kindLabel(media), languageName(media.originalLanguage)]
    .filter(Boolean)
    .join(' · ')
  return (
    <article className="hover:bg-accent/60 relative grid grid-cols-[1.5rem_2.75rem_1fr] items-center gap-3 rounded-xl px-2 py-2.5 transition-colors">
      <span className="font-display text-muted-foreground text-right text-lg tabular-nums">
        {rank}
      </span>
      <Poster media={media} fallbackTitle={false} className="rounded-md shadow-none" />
      <div className="min-w-0">
        <Link
          to={`/title/${media.id}`}
          className="block rounded-sm after:absolute after:inset-0 after:content-['']"
        >
          <TitlePair media={media} size="sm" as="h3" truncate />
        </Link>
        <p className="text-muted-foreground truncate text-xs">{meta}</p>
      </div>
    </article>
  )
}

function ContinueCard({ entry, onNext }: { entry: LibraryEntrySummary; onNext: () => void }) {
  const progress = entry.progress
  const finished = progress?.total != null && progress.watched >= progress.total
  return (
    <article className="group/continue bg-card hover:bg-accent/50 relative grid grid-cols-[7rem_1fr] gap-4 rounded-2xl border p-3.5 transition-colors sm:grid-cols-[8.5rem_1fr] sm:gap-5">
      <Poster media={entry.media} fallbackTitle={false} className="rounded-lg" />
      <div className="flex min-w-0 flex-col py-1">
        <Link
          to={`/title/${entry.media.id}`}
          className="rounded-sm after:absolute after:inset-0 after:content-['']"
        >
          <TitlePair media={entry.media} size="md" as="h3" />
        </Link>
        {progress && <ProgressFilament progress={progress} className="mt-auto pt-3" />}
        <Button
          size="sm"
          variant="secondary"
          onClick={onNext}
          disabled={finished || !progress}
          className="relative z-10 mt-3 self-start"
        >
          <Plus data-icon="inline-start" aria-hidden />
          {finished ? 'All caught up' : 'Next episode'}
        </Button>
      </div>
    </article>
  )
}
