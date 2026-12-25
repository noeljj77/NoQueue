'use client'

import { useTheme } from '@/app/theme'
import { useSheetOpen } from '@/components/ui/openSheets'
import { Toaster as Sonner, type ToasterProps } from 'sonner'
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon } from 'lucide-react'
import { Spines } from '@/components/feedback/ShelfLoader'

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme } = useTheme()
  const sheet = useSheetOpen()

  return (
    <Sonner
      theme={resolvedTheme}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Spines className="text-primary" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          // Still usable while a dialog has the rest of the page switched off.
          toast: 'cn-toast pointer-events-auto [overflow-wrap:anywhere]',
        },
      }}
      {...props}
      // A sheet covers the bottom of the screen, so its title and buttons stay clear of toasts.
      position={sheet ? 'top-center' : props.position}
    />
  )
}

export { Toaster }
