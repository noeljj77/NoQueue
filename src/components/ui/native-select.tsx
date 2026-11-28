import { ChevronDown } from 'lucide-react'
import type * as React from 'react'
import { cn } from '@/lib/utils'

/** A styled native <select>: long option lists, type-ahead and the phone's own picker for free. */
function NativeSelect({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className={cn('relative', className)}>
      <select
        data-slot="native-select"
        className="border-input bg-card text-foreground focus-visible:border-ring focus-visible:ring-ring/25 h-11 w-full appearance-none rounded-xl border pr-9 pl-3 text-sm focus-visible:ring-3 focus-visible:outline-none disabled:opacity-50"
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
      />
    </div>
  )
}

export { NativeSelect }
