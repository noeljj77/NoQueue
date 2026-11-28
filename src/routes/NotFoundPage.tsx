import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-4xl font-semibold">Page not found</h1>
      <p className="mt-4 text-neutral-400">That page doesn&apos;t exist.</p>
      <Link to="/" className="mt-8 inline-block underline underline-offset-4">
        Back to the start
      </Link>
    </main>
  )
}
