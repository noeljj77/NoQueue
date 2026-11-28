import type { ReactNode } from 'react'
import { hueFromString } from '@/lib/format'
import { cn } from '@/lib/utils'

interface BackdropHeroProps {
  /** Seed for the fallback ground when there is no backdrop image. */
  seed: string
  backdropUrl?: string | null
  children: ReactNode
  className?: string
}

/**
 * Wide cinematic panel. The image sits under a gradient that guarantees text
 * contrast; with no image, a warm ground derived from the seed stands in.
 */
export function BackdropHero({ seed, backdropUrl, children, className }: BackdropHeroProps) {
  const hue = hueFromString(seed)
  return (
    <section
      className={cn('relative isolate overflow-hidden rounded-2xl', className)}
      style={{ backgroundColor: `oklch(0.24 0.04 ${hue})` }}
    >
      {backdropUrl && (
        <img
          src={backdropUrl}
          alt=""
          className="absolute inset-0 -z-10 size-full object-cover"
          loading="eager"
        />
      )}
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          backgroundImage: `radial-gradient(90% 80% at 15% -10%, oklch(from var(--primary) l c h / 0.22), transparent 60%), linear-gradient(to top, var(--background) 2%, oklch(from var(--background) l c h / 0.7) 45%, oklch(from var(--background) l c h / 0.15))`,
        }}
      />
      {children}
    </section>
  )
}
