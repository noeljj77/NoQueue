import { Film } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { SampleDataNote } from '@/components/feedback/SampleDataNote'
import { BackdropHero } from '@/components/media/BackdropHero'
import { Poster } from '@/components/media/Poster'
import { StatusBadge } from '@/components/media/StatusBadge'
import { TitlePair } from '@/components/media/TitlePair'
import { Button } from '@/components/ui/button'
import { sampleLibrary, sampleMedia } from '@/dev/fixtures'
import { kindLabel, languageName } from '@/lib/format'
import type { MediaSummary } from '@/types/media'

const catalogue = Object.values(sampleMedia) as MediaSummary[]

export function TitlePage() {
  const { id } = useParams()
  const media = catalogue.find((item) => item.id === id)

  if (!media) {
    return (
      <EmptyState
        icon={Film}
        title="Title not found"
        action={
          <Button asChild>
            <Link to="/search">Search the catalogue</Link>
          </Button>
        }
      >
        This title isn’t in the catalogue yet.
      </EmptyState>
    )
  }

  const entry = sampleLibrary.find((item) => item.media.id === media.id)
  const facts = [
    media.releaseYear,
    kindLabel(media),
    languageName(media.originalLanguage),
    media.runtimeMinutes ? `${media.runtimeMinutes} min` : null,
    media.episodeCount ? `${media.episodeCount} episodes` : null,
  ].filter(Boolean)

  return (
    <div className="space-y-10">
      <BackdropHero
        seed={media.title}
        backdropUrl={media.backdropUrl}
        className="-mx-4 -mt-6 sm:mx-0 sm:mt-0"
      >
        <div className="grid min-h-[22rem] grid-cols-[7.5rem_1fr] items-end gap-5 p-5 sm:grid-cols-[11rem_1fr] sm:gap-8 sm:p-8 lg:min-h-[26rem]">
          <Poster media={media} priority />
          <div className="min-w-0 space-y-4 pb-1">
            <TitlePair media={media} size="xl" as="h1" />
            <p className="text-muted-foreground text-sm">{facts.join(' · ')}</p>
            {entry && <StatusBadge status={entry.status} className="text-sm" />}
          </div>
        </div>
      </BackdropHero>

      <div className="grid gap-10 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-5">
          {media.overview && (
            <p className="max-w-[65ch] text-lg leading-relaxed">{media.overview}</p>
          )}
          {media.genres && media.genres.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Genres">
              {media.genres.map((genre) => (
                <li
                  key={genre}
                  className="text-muted-foreground rounded-full border px-3 py-1 text-sm"
                >
                  {genre}
                </li>
              ))}
            </ul>
          )}
        </div>
        <SampleDataNote
          className="self-start"
          what="Sample title — adding to your library arrives with the catalogue."
        />
      </div>
    </div>
  )
}
