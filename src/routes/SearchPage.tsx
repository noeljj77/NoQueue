import { lazy } from 'react'
import { NotConnected } from '@/components/feedback/NotConnected'
import { LiveSearch } from '@/features/catalog/LiveSearch'
import { isSupabaseConfigured } from '@/lib/config'

// The sample screen exists only in development builds.
const SampleSearch = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('@/dev/SampleSearch')).SampleSearch }))
  : NotConnected

export function SearchPage() {
  return isSupabaseConfigured ? <LiveSearch /> : <SampleSearch />
}
