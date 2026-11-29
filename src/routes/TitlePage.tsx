import { parseCatalogKey } from '@catalog/contract'
import { lazy } from 'react'
import { useParams } from 'react-router'
import { NotConnected } from '@/components/feedback/NotConnected'
import { CatalogTitle, SavedTitle, TitleNotFound } from '@/features/catalog/title/CatalogTitle'
import { isSupabaseConfigured } from '@/lib/config'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// The sample screen exists only in development builds.
const SampleTitle = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('@/dev/SampleTitle')).SampleTitle }))
  : NotConnected

/** `/title/tmdb-movie-603` (catalogue), `/title/<uuid>` (saved), or sample ids in preview mode. */
export function TitlePage() {
  const { id = '' } = useParams()
  if (!isSupabaseConfigured) return <SampleTitle />
  const catalogRef = parseCatalogKey(id)
  if (catalogRef) return <CatalogTitle key={id} catalogRef={catalogRef} />
  if (UUID.test(id)) return <SavedTitle key={id} id={id} />
  return <TitleNotFound />
}
