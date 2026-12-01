import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { ErrorState } from '@/components/feedback/ErrorState'
import { reportError } from '@/lib/reportErrors'

/** Last resort for a page that failed to load or crashed (e.g. a new version was deployed). */
export function RouteError() {
  const error = useRouteError()
  useEffect(() => reportError(error), [error])
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Something went wrong.'
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center p-6">
      <h1 className="sr-only">Something went wrong</h1>
      <ErrorState
        title="This page didn’t load"
        message={`${message} Reloading usually fixes it.`}
        onRetry={() => window.location.reload()}
      />
    </main>
  )
}
