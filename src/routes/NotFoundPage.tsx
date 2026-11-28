import { Compass } from 'lucide-react'
import { Link } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-10 sm:px-8">
      <Link to="/" aria-label="NoQueue home" className="inline-block rounded-lg">
        <Wordmark />
      </Link>
      <h1 className="font-display mt-14 text-5xl">Page not found</h1>
      <EmptyState
        icon={Compass}
        title="That page doesn’t exist"
        className="mt-8"
        action={
          <Button asChild>
            <Link to="/">Back to the start</Link>
          </Button>
        }
      >
        The link may be old or mistyped.
      </EmptyState>
    </main>
  )
}
