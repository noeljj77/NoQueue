import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AppProviders } from '@/app/providers'
import { routeObjects } from '@/app/router'

/** Render the real route tree at `path`, with app providers. */
export function renderRoute(path: string) {
  const router = createMemoryRouter(routeObjects, { initialEntries: [path] })
  return {
    router,
    ...render(
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>,
    ),
  }
}
