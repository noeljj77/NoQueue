import { useId } from 'react'
import { cn } from '@/lib/utils'

/** NoQueue mark: the N drawn as one stroke, lit from above. */
export function Mark({ className }: { className?: string }) {
  const gradientId = useId()
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-8 shrink-0', className)}>
      <defs>
        <radialGradient id={gradientId} cx="50%" cy="0%" r="90%">
          <stop offset="0%" stopColor="oklch(0.8 0.145 72)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="oklch(0.8 0.145 72)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="oklch(0.21 0.014 60)" />
      <rect width="32" height="32" rx="9" fill={`url(#${gradientId})`} />
      <path
        d="M10 22.5V9.5l12 13V9.5"
        fill="none"
        stroke="oklch(0.94 0.02 80)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Wordmark({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <Mark />
      {!compact && <span className="font-display text-xl leading-none">NoQueue</span>}
    </span>
  )
}
