import { Unplug } from 'lucide-react'
import { EmptyState } from './EmptyState'

/** A deployment without its Supabase settings: say so instead of pretending. */
export function NotConnected() {
  return (
    <EmptyState icon={Unplug} title="Not connected">
      This copy of NoQueue isn’t connected to its database yet.
    </EmptyState>
  )
}
