import { parseCatalogKey } from '@catalog/contract'
import { useParams } from 'react-router'
import { SampleDataNote } from '@/components/feedback/SampleDataNote'
import { StatusBadge } from '@/components/media/StatusBadge'
import { sampleLibrary, sampleMedia } from '@/dev/fixtures'
import { CatalogTitle, SavedTitle, TitleNotFound } from '@/features/catalog/title/CatalogTitle'
import { TitleView } from '@/features/catalog/title/TitleView'
import { isSupabaseConfigured } from '@/lib/config'
import { kindLabel, languageName } from '@/lib/format'
import type { MediaSummary } from '@/types/media'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** `/title/tmdb-movie-603` (catalogue), `/title/<uuid>` (saved), or sample ids in preview mode. */
export function TitlePage() {
  const { id = '' } = useParams()
  if (!isSupabaseConfigured) return <SampleTitle id={id} />
  const catalogRef = parseCatalogKey(id)
  if (catalogRef) return <CatalogTitle key={id} catalogRef={catalogRef} />
  if (UUID.test(id)) return <SavedTitle key={id} id={id} />
  return <TitleNotFound />
}

const catalogue = Object.values(sampleMedia) as MediaSummary[]

function SampleTitle({ id }: { id: string }) {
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
