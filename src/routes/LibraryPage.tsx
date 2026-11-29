import { lazy } from 'react'
import { NotConnected } from '@/components/feedback/NotConnected'
import { LiveLibrary } from '@/features/library/LiveLibrary'
import { isSupabaseConfigured } from '@/lib/config'

// The sample screen exists only in development builds.
const SampleLibrary = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('@/dev/SampleLibrary')).SampleLibrary }))
  : NotConnected

export function LibraryPage() {
  return isSupabaseConfigured ? <LiveLibrary /> : <SampleLibrary />
}
