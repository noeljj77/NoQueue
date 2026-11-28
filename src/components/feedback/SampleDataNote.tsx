import { FlaskConical } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Marks a screen that is showing development sample data, not the user's library. */
export function SampleDataNote({ className, what }: { className?: string; what?: string }) {
  return (
    <p
      className={cn(
        'text-muted-foreground inline-flex items-center gap-2 rounded-full border border-dashed px-3 py-1 text-xs',
        className,
      )}
    >
      <FlaskConical aria-hidden className="size-3.5" />
      {what ?? 'Sample data — your real library appears once sign-in is connected.'}
    </p>
  )
}
