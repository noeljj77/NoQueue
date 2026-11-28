import { Link } from 'react-router'
import { appRoutes } from '@/app/routes'

interface PlaceholderPageProps {
  title: string
}

/**
 * Milestone 0 scaffold page. Each route gets its real screen in Milestone 1+;
 * until then this proves routing works and lists every route.
 */
export function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <p className="text-sm tracking-widest text-neutral-400 uppercase">NoQueue · scaffold</p>
      <h1 className="mt-2 text-4xl font-semibold">{title}</h1>
      <nav aria-label="All routes" className="mt-10">
        <ul className="grid gap-2 sm:grid-cols-2">
          {appRoutes
            .filter((route) => !route.path.includes(':'))
            .map((route) => (
              <li key={route.path}>
                <Link
                  to={route.path}
                  className="block rounded-lg border border-neutral-800 px-4 py-3 hover:bg-neutral-900"
                >
                  <span className="block font-medium">{route.title}</span>
                  <span className="text-sm text-neutral-400">{route.path}</span>
                </Link>
              </li>
            ))}
        </ul>
      </nav>
    </main>
  )
}
