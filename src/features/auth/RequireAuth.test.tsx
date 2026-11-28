import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RequireAuth } from '@/features/auth/RequireAuth'

const authState = {
  configured: true,
  ready: true,
  session: null as object | null,
}

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => authState,
}))

function renderGuarded() {
  const router = createMemoryRouter(
    [
      { path: '/', element: <h1>Landing</h1> },
      {
        element: <RequireAuth />,
        children: [{ path: '/library', element: <h1>Library</h1> }],
      },
    ],
    { initialEntries: ['/library'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('RequireAuth', () => {
  beforeEach(() => {
    authState.configured = true
    authState.ready = true
    authState.session = null
  })

  it('sends visitors without a session to the landing page', async () => {
    const router = renderGuarded()
    expect(await screen.findByRole('heading', { name: 'Landing' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('shows the app to a signed-in user', async () => {
    authState.session = { access_token: 'test' }
    renderGuarded()
    expect(await screen.findByRole('heading', { name: 'Library' })).toBeInTheDocument()
  })

  it('waits for the stored session before deciding', () => {
    authState.ready = false
    renderGuarded()
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })

  it('keeps sample-preview mode open when Supabase is not configured', async () => {
    authState.configured = false
    renderGuarded()
    expect(await screen.findByRole('heading', { name: 'Library' })).toBeInTheDocument()
  })
})
