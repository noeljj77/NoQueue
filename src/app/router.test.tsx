import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routeObjects } from '@/app/router'
import { appRoutes } from '@/app/routes'

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routeObjects, { initialEntries: [path] })} />)
}

describe('router', () => {
  it.each([
    ['/', 'Welcome'],
    ['/library', 'Library'],
    ['/title/abc', 'Title'],
    ['/profile/someone', 'Profile'],
  ])('renders %s', (path, title) => {
    renderAt(path)
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
  })

  it('shows a not-found page for unknown paths', () => {
    renderAt('/nope')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('declares every route from the spec exactly once', () => {
    const paths = appRoutes.map((route) => route.path)
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths).toHaveLength(12)
  })
})
