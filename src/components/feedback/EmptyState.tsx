import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  children?: ReactNode
  /** Primary next step — a real, working action. */
  action?: ReactNode
  className?: string
}

/** Teaches the next step rather than just reporting emptiness. */
export function EmptyState({ icon: Icon, title, children, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'lamp flex flex-col items-center rounded-2xl border border-dashed px-6 py-14 text-center',
        className,
      )}
    >
      <span className="bg-primary/12 text-primary grid size-12 place-items-center rounded-full">
        <Icon aria-hidden className="size-5" />
      </span>
      <h2 className="font-display mt-5 text-2xl">{title}</h2>
      {children && (
        <div className="text-muted-foreground mt-2 max-w-md text-sm leading-relaxed">
          {children}
        </div>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
