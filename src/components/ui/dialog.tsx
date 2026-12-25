import * as React from 'react'
import { cn } from 'cn'
import { Dialog as DialogPrimitive } from 'radix-ui'

import { Button } from '@/components/ui/button'
import { placeOf, returnTo } from '@/lib/focus'
import { XIcon } from 'lucide-react'

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 isolate z-50 bg-[oklch(0.08_0.01_50/0.62)] duration-150 supports-backdrop-filter:backdrop-blur-[2px]',
        className,
      )}
      {...props}
    />
  )
}

type Content = React.ComponentProps<typeof DialogPrimitive.Content>

/**
 * Called by what a dialog mounts as it opens. Closing returns focus to where it
 * was, however the dialog was opened (Radix alone only knows its own trigger),
 * and using a toast doesn't count as clicking outside.
 */
export function useDialogManners({
  onCloseAutoFocus,
  onPointerDownOutside,
}: Pick<Content, 'onCloseAutoFocus' | 'onPointerDownOutside'>) {
  const [origin] = React.useState(() => {
    const focused = document.activeElement
    return focused instanceof HTMLElement && focused !== document.body ? placeOf(focused) : null
  })
  return {
    onCloseAutoFocus: (event: Event) => {
      onCloseAutoFocus?.(event)
      if (event.defaultPrevented || !origin) return
      event.preventDefault()
      returnTo(origin)
    },
    onPointerDownOutside: (event: Parameters<NonNullable<Content['onPointerDownOutside']>>[0]) => {
      onPointerDownOutside?.(event)
      if ((event.target as Element).closest('[data-sonner-toaster]')) event.preventDefault()
    },
  }
}

/** Mounted only while the dialog is open. */
function Panel(props: Content) {
  return <DialogPrimitive.Content {...props} {...useDialogManners(props)} />
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
}) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <Panel
        data-slot="dialog-content"
        className={cn(
          // Its own scroll box, so the sticky footer pins to the dialog, not the page behind it.
          'bg-popover text-popover-foreground ring-foreground/10 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto overscroll-contain rounded-2xl p-6 text-sm shadow-[0_30px_60px_-20px_oklch(0.05_0.02_50/0.7)] ring-1 duration-150 outline-none has-data-[slot=dialog-footer]:scroll-pb-28 sm:max-w-md sm:has-data-[slot=dialog-footer]:scroll-pb-20',
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <Button variant="ghost" className="absolute top-3 right-3" size="icon-sm">
              <XIcon />
              <span className="sr-only">Close</span>
            </Button>
          </DialogPrimitive.Close>
        )}
      </Panel>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="dialog-header" className={cn('flex flex-col gap-2', className)} {...props} />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        // Opaque and pinned to the bottom, so a long form scrolls under it and Save stays in reach.
        'sticky -bottom-6 z-10 -mx-6 -mb-6 flex flex-col-reverse gap-2 rounded-b-2xl border-t bg-[color-mix(in_oklab,var(--muted)_40%,var(--popover))] px-6 py-4 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Close</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('font-display pr-8 text-2xl leading-tight [overflow-wrap:anywhere]', className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        'text-muted-foreground *:[a]:hover:text-foreground text-sm [overflow-wrap:anywhere] *:[a]:underline *:[a]:underline-offset-3',
        className,
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
