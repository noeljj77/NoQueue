import { useParams } from 'react-router'
import { SampleDataNote } from '@/components/feedback/SampleDataNote'
import { StatusBadge } from '@/components/media/StatusBadge'
import { sampleLibrary, sampleMedia } from '@/dev/fixtures'
import { TitleNotFound } from '@/features/catalog/title/CatalogTitle'
import { TitleView } from '@/features/catalog/title/TitleView'
import { kindLabel, languageName } from '@/lib/format'
import type { MediaSummary } from '@/types/media'

const catalogue = Object.values(sampleMedia) as MediaSummary[]

export function SampleTitle() {
  const { id = '' } = useParams()
  const media = catalogue.find((item) => item.id === id)
  if (!media) return <TitleNotFound />
  const entry = sampleLibrary.find((item) => item.media.id === media.id)
  return (
    <TitleView
      media={media}
      facts={[
        media.releaseYear,
        kindLabel(media),
        languageName(media.originalLanguage),
        media.runtimeMinutes ? `${media.runtimeMinutes} min` : null,
        media.episodeCount ? `${media.episodeCount} episodes` : null,
      ]}
      action={entry && <StatusBadge status={entry.status} className="text-sm" />}
      aside={
        <SampleDataNote what="Sample title — the live catalogue connects once Supabase is set up." />
      }
    />
  )
}
