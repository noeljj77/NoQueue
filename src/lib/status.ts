import {
  CircleCheck,
  CircleDashed,
  CirclePause,
  CirclePlay,
  CircleX,
  type LucideIcon,
} from 'lucide-react'
import type { LibraryStatus } from '@/types/media'

interface StatusMeta {
  label: string
  icon: LucideIcon
  /** Text colour class; always paired with the icon and label, never alone. */
  tone: string
}

export const statusMeta: Record<LibraryStatus, StatusMeta> = {
  planned: { label: 'Watchlist', icon: CircleDashed, tone: 'text-status-planned' },
  watching: { label: 'Watching', icon: CirclePlay, tone: 'text-status-watching' },
  completed: { label: 'Completed', icon: CircleCheck, tone: 'text-status-completed' },
  on_hold: { label: 'On hold', icon: CirclePause, tone: 'text-status-on-hold' },
  dropped: { label: 'Dropped', icon: CircleX, tone: 'text-status-dropped' },
}

/** What an empty tab of the library says. */
export const nothingIn = (status: LibraryStatus) =>
  status === 'planned'
    ? 'Your watchlist is empty'
    : `Nothing ${statusMeta[status].label.toLowerCase()}`
