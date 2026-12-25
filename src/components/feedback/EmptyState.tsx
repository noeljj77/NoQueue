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
        'bg-card flex flex-col items-center rounded-2xl px-6 py-14 text-center',
        className,
      )}
    >
      <span className="bg-foreground/8 text-muted-foreground grid size-12 place-items-center rounded-full">
        <Icon aria-hidden className="size-5" />
      </span>
      <h2 className="mt-5 text-xl font-bold">{title}</h2>
      {children && (
        <div className="text-muted-foreground mt-2 w-full max-w-md text-sm leading-relaxed [overflow-wrap:anywhere]">
          {children}
        </div>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
