import { lazy } from 'react'
import { NotConnected } from '@/components/feedback/NotConnected'
import { LiveDashboard } from '@/features/dashboard/LiveDashboard'
import { isSupabaseConfigured } from '@/lib/config'

// The sample screen exists only in development builds.
const SampleDashboard = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('@/dev/SampleDashboard')).SampleDashboard }))
  : NotConnected

export function DashboardPage() {
  return isSupabaseConfigured ? <LiveDashboard /> : <SampleDashboard />
}
