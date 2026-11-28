import { statusMeta } from '@/lib/status'
import { cn } from '@/lib/utils'
import type { LibraryStatus } from '@/types/media'

interface StatusBadgeProps {
  status: LibraryStatus
  className?: string
}

/** Icon + label + tone: status is never conveyed by colour alone. */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const { label, icon: Icon, tone } = statusMeta[status]
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', tone, className)}>
      <Icon aria-hidden className="size-3.5" />
      <span>{label}</span>
    </span>
  )
}
