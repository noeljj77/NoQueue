import { SlidersHorizontal, X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer'
import { cn } from '@/lib/utils'

export interface FilterChip {
  key: string
  label: string
  onRemove: () => void
}

/** A labelled control in a filter bar. */
export function FilterField({
  label,
  children,
}: {
  label: string
  children: (id: string) => ReactNode
}) {
  const id = useId()
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="text-muted-foreground block text-xs">
        {label}
      </label>
      {children(id)}
    </div>
  )
}

interface FilterBarProps {
  /** Drawer heading and fieldset legend, e.g. "Catalogue filters". */
  title: string
  /** One line under the drawer heading. */
  description: string
  /** The controls; rendered inline on desktop and again in the phone drawer. */
  fields: ReactNode
  chips: FilterChip[]
  onClear: () => void
  /** Grid columns for the desktop row. */
  columnsClassName?: string
  /** Keep the filters in the drawer on every screen size (for long, rarely used lists). */
  collapsed?: boolean
  /** Shown first in the button row, e.g. a search box. */
  leading?: ReactNode
}

/** Filters in one row on desktop, in a bottom drawer on phones, with removable chips. */
export function FilterBar({
  title,
  description,
  fields,
  chips,
  onClear,
  columnsClassName = 'md:grid-cols-3 lg:grid-cols-5',
  collapsed = false,
  leading,
}: FilterBarProps) {
  return (
    <div className="space-y-4">
      {!collapsed && (
        <fieldset className={cn('hidden gap-3 md:grid', columnsClassName)}>
          <legend className="sr-only">{title}</legend>
          {fields}
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {leading}
        <Drawer>
          <DrawerTrigger asChild>
            <Button variant="outline" className={cn(!collapsed && 'md:hidden')}>
              <SlidersHorizontal data-icon="inline-start" aria-hidden />
              Filters
              {chips.length > 0 && (
                <span className="bg-primary text-primary-foreground grid size-5 place-items-center rounded-full text-xs tabular-nums">
                  {chips.length}
                </span>
              )}
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{title}</DrawerTitle>
              <DrawerDescription>{description}</DrawerDescription>
            </DrawerHeader>
            <fieldset className="grid max-h-[60dvh] gap-4 overflow-y-auto px-4">
              <legend className="sr-only">{title}</legend>
              {fields}
            </fieldset>
            <DrawerFooter className="flex-row">
              <Button
                variant="ghost"
                className="flex-1"
                onClick={onClear}
                disabled={chips.length === 0}
              >
                Clear all
              </Button>
              <DrawerClose asChild>
                <Button className="flex-1">Show results</Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>

        {chips.length > 0 && (
          <ul className="contents" aria-label="Active filters">
            {chips.map((chip) => (
              <li key={chip.key}>
                <button
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`Remove filter: ${chip.label}`}
                  className="bg-primary/12 text-foreground hover:bg-primary/20 inline-flex h-9 items-center gap-1.5 rounded-full pr-2.5 pl-3.5 text-sm transition-colors"
                >
                  {chip.label}
                  <X aria-hidden className="text-muted-foreground size-3.5" />
                </button>
              </li>
            ))}
            <li>
              <Button
                variant="link"
                size="sm"
                onClick={onClear}
                className={cn(!collapsed && 'hidden md:inline-flex')}
              >
                Clear all
              </Button>
            </li>
          </ul>
        )}
      </div>
    </div>
  )
}
