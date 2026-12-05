import { cn } from '@/lib/utils'
import './loader.css'

/** Four spines rocking on a shelf, the size of the text around it. For buttons. */
export function Spines({ className }: { className?: string }) {
  return (
    <span aria-hidden data-icon="inline-start" className={cn('spines', className)}>
      <span />
      <span />
      <span />
      <span />
    </span>
  )
}

/** Something on its way: a disc rising out of a book and sinking back, and what it's waiting for. */
export function ShelfLoader({
  label = 'Loading…',
  className,
}: {
  label?: string
  className?: string
}) {
  return (
    <div
      role="status"
      className={cn('flex flex-col items-center justify-center gap-4 py-16', className)}
    >
      <span aria-hidden className="disc-book">
        <span className="disc-book-slot">
          <span className="disc-book-disc">
            <span className="disc" />
          </span>
        </span>
        <span className="disc-book-cover" />
      </span>
      <span className="text-muted-foreground text-sm">{label}</span>
    </div>
  )
}
