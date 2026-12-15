import type { CSSProperties, ReactNode } from 'react'
import { SetBand, type Band } from './useTitleBand'

export function BandProvider({
  onChange,
  children,
}: {
  onChange: (band: Band | null) => void
  children: ReactNode
}) {
  return <SetBand.Provider value={onChange}>{children}</SetBand.Provider>
}

/** The band itself: drawn once by the shell, behind everything, under the status bar too. */
export function TitleBand({ band }: { band: Band | null }) {
  if (!band) return null
  return (
    <div
      aria-hidden
      data-band
      className="band pointer-events-none absolute inset-x-0 top-[calc(-1*env(safe-area-inset-top))] -z-10"
      style={
        {
          '--band-hue': band.hue,
          height: `calc(${band.bottom}px + env(safe-area-inset-top))`,
        } as CSSProperties
      }
    />
  )
}
