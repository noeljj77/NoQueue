import { X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useMyShowcase } from './queries'
import { UNLOCK_AT } from './showcase'

const KEY = 'noqueue-showcase-invite'

function dismissed() {
  try {
    return localStorage.getItem(KEY) === 'no'
  } catch {
    return false
  }
}

/** Said once on Home, when there's enough for a showcase and none has been made. */
export function ShowcaseInvite({ finished }: { finished: number }) {
  const showcase = useMyShowcase()
  const [hidden, setHidden] = useState(dismissed)
  if (hidden || finished < UNLOCK_AT || showcase.data !== null) return null
  return (
    <section
      aria-label="Showcase"
      className="bg-card lamp flex items-center gap-4 rounded-2xl border p-5"
    >
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-xl leading-tight">You have enough for a showcase.</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Arrange what you’ve finished on a shelf of your own, and show people.
        </p>
      </div>
      <Button asChild>
        <Link to="/showcase">Make it</Link>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Not now"
        onClick={() => {
          setHidden(true)
          try {
            localStorage.setItem(KEY, 'no')
          } catch {
            // It comes back next time, which is all that's lost.
          }
        }}
      >
        <X aria-hidden />
      </Button>
    </section>
  )
}
