/**
 * A dialog on laptops, a bottom sheet on phones: the same parts as `./dialog`, so
 * a dialog switches by changing its import.
 *
 * The sheet is vaul's drawer (Radix Dialog underneath, so focus trapping, Escape
 * and the title and description labels are the dialog's own). It grows to fit
 * its content up to half the screen; anything taller can be pulled up to full
 * height by the grabber, header or footer, and pulled back down. A swipe down
 * closes it. Its header and footer stay put while the middle scrolls.
 */
import * as React from 'react'
import { cn } from 'cn'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { XIcon } from 'lucide-react'
import { Drawer as DrawerPrimitive } from 'vaul'

import { Button } from '@/components/ui/button'
import * as Centred from '@/components/ui/dialog'
import { sheetOpened } from '@/components/ui/openSheets'
import { useIsPhone } from '@/hooks/useIsPhone'

const SheetContext = React.createContext(false)
const useSheet = () => React.useContext(SheetContext)

/** How far a pull on the header or footer must go to change height. */
const PULL = 40

function Dialog(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const phone = useIsPhone()
  return (
    <SheetContext value={phone}>
      {phone ? (
        <DrawerPrimitive.Root data-slot="drawer" {...props} />
      ) : (
        <Centred.Dialog {...props} />
      )}
    </SheetContext>
  )
}

function DialogTrigger(props: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return useSheet() ? (
    <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
  ) : (
    <Centred.DialogTrigger {...props} />
  )
}

function DialogClose(props: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return useSheet() ? (
    <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
  ) : (
    <Centred.DialogClose {...props} />
  )
}

function DialogTitle(props: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return useSheet() ? (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      {...props}
      className={cn(
        'font-display pr-10 text-2xl leading-tight [overflow-wrap:anywhere]',
        props.className,
      )}
    />
  ) : (
    <Centred.DialogTitle {...props} />
  )
}

function DialogDescription(props: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return useSheet() ? (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      {...props}
      className={cn('text-muted-foreground text-sm [overflow-wrap:anywhere]', props.className)}
    />
  ) : (
    <Centred.DialogDescription {...props} />
  )
}

function DialogHeader(props: React.ComponentProps<'div'>) {
  return <Centred.DialogHeader {...props} />
}

function DialogFooter(props: React.ComponentProps<typeof Centred.DialogFooter>) {
  return useSheet() ? (
    <div
      data-slot="drawer-footer"
      {...props}
      className={cn(
        'flex flex-col-reverse gap-2 px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]',
        props.className,
      )}
    />
  ) : (
    <Centred.DialogFooter {...props} />
  )
}

type ContentProps = React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
}

function DialogContent({ className, ...props }: ContentProps) {
  // A dialog's class names size and scroll a centred box, so the sheet leaves them out.
  return useSheet() ? (
    <SheetContent {...props} />
  ) : (
    <Centred.DialogContent className={className} {...props} />
  )
}

const isPart = (node: React.ReactNode, part: React.ElementType) =>
  React.isValidElement(node) && node.type === part

/** Mounted only while the sheet is open. */
function SheetPanel(props: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  React.useEffect(() => sheetOpened(), [])
  return <DrawerPrimitive.Content {...props} {...Centred.useDialogManners(props)} />
}

function SheetContent({
  children,
  showCloseButton = true,
  onPointerDown,
  onPointerUp,
  onOpenAutoFocus,
  ...props
}: Omit<ContentProps, 'className'>) {
  const [full, setFull] = React.useState(false)
  const sheet = React.useRef<HTMLDivElement>(null)
  const overlay = React.useRef<HTMLDivElement>(null)
  const body = React.useRef<HTMLDivElement>(null)
  const pull = React.useRef<{ y: number; grabber: boolean } | null>(null)

  // The header and footer sit outside the part that scrolls, so they are always
  // there to pull on and the main action never scrolls out of reach.
  const parts = React.Children.toArray(children)
  const header = parts.filter((p) => isPart(p, DialogHeader))
  const footer = parts.filter((p) => isPart(p, DialogFooter))
  const middle = parts.filter((p) => !isPart(p, DialogHeader) && !isPart(p, DialogFooter))

  /** A swipe can be refused, to ask about unsaved work: the sheet then slides back. */
  const settle = () => {
    if (sheet.current?.dataset.state !== 'open') return
    sheet.current.style.transform = 'translate3d(0, 0, 0)'
    if (overlay.current) overlay.current.style.opacity = '1'
  }

  const canGrow = () => !!body.current && body.current.scrollHeight > body.current.clientHeight

  return (
    <DrawerPrimitive.Portal>
      <DrawerPrimitive.Overlay
        data-slot="drawer-overlay"
        ref={overlay}
        className="fixed inset-x-0 top-0 bottom-[calc(-1*var(--pin-bottom))] z-50 bg-[oklch(0.08_0.01_50/0.62)]"
      />
      <SheetPanel
        data-slot="sheet-content"
        ref={sheet}
        data-height={full ? 'full' : 'half'}
        // In light mode the glass sits over the dimmed page, so it is made nearly solid
        // to keep muted text above 4.5:1 whatever shows through.
        className="glass glass-edge text-popover-foreground not-dark:bg-card/95! fixed inset-x-0 bottom-[calc(-1*var(--pin-bottom))] z-50 rounded-t-[1.75rem] text-sm outline-none"
        // Focus the sheet itself, as a dialog would its first field: a phone keyboard
        // or a focus ring on the first control is a surprise when a sheet slides up.
        onOpenAutoFocus={(event) => {
          onOpenAutoFocus?.(event)
          if (event.defaultPrevented) return
          event.preventDefault()
          sheet.current?.focus({ preventScroll: true })
        }}
        onPointerDown={(event) => {
          onPointerDown?.(event)
          const target = event.target as Element
          pull.current = body.current?.contains(target)
            ? null
            : { y: event.clientY, grabber: !!target.closest('[data-grabber]') }
        }}
        onPointerUp={(event) => {
          onPointerUp?.(event)
          requestAnimationFrame(settle)
          const start = pull.current
          pull.current = null
          if (!start) return
          const up = start.y - event.clientY
          if (Math.abs(up) < 6 && start.grabber) setFull((f) => (f ? false : canGrow()))
          else if (up > PULL && !full && canGrow()) setFull(true)
          else if (up < -PULL && full) setFull(false)
        }}
        {...props}
      >
        <div
          className={cn(
            'flex flex-col transition-[max-height] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]',
            full
              ? 'max-h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)]'
              : 'max-h-[max(50dvh,22rem)]',
          )}
        >
          <div data-grabber aria-hidden className="grid h-6 shrink-0 place-items-center">
            <div className="bg-foreground/25 h-1.5 w-10 rounded-full" />
          </div>
          {header.length > 0 && <div className="shrink-0 px-6 pt-1 pb-1">{header}</div>}
          <div
            ref={body}
            className={cn(
              'grid min-h-0 flex-1 scroll-py-5 grid-cols-[minmax(0,1fr)] content-start gap-5 overflow-y-auto overscroll-contain px-6 pt-3 pb-4',
              // What scrolls fades out under the header and footer instead of being cut.
              '[mask-image:linear-gradient(to_bottom,transparent,#000_0.75rem,#000_calc(100%-1rem),transparent)]',
              footer.length === 0 && 'pb-[max(1.5rem,env(safe-area-inset-bottom))]',
            )}
          >
            {middle}
          </div>
          {footer}
        </div>
        {showCloseButton && (
          <DrawerPrimitive.Close data-slot="drawer-close" asChild>
            <Button variant="ghost" className="absolute top-5 right-3" size="icon-sm">
              <XIcon />
              <span className="sr-only">Close</span>
            </Button>
          </DrawerPrimitive.Close>
        )}
      </SheetPanel>
    </DrawerPrimitive.Portal>
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
}
