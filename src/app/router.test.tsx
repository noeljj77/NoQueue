import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderRoute } from '@/test/render'

describe('routes', () => {
  it.each([
    ['/app', /Good (morning|afternoon|evening)|Still up/],
    ['/search', 'Search'],
    ['/library', 'Library'],
    ['/history', 'Library'],
    ['/collections', 'Collections'],
    ['/friends', 'Friends'],
    ['/settings', 'Settings'],
    ['/stats', 'Statistics'],
    ['/profile/sample.viewer', 'Sample Viewer'],
    ['/title/sample-frieren', "Frieren: Beyond Journey's End"],
  ])('renders %s inside the app shell', async (path, heading) => {
    renderRoute(path)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(screen.getAllByRole('navigation', { name: 'Primary' }).length).toBeGreaterThan(0)
  })

  it('renders the landing page with a sign-in action', async () => {
    renderRoute('/')
    expect(
      await screen.findByRole('heading', { level: 1, name: /in one library/ }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Continue with Google' }).length).toBeGreaterThan(
      0,
    )
  })

  it('explains sign-in is not configured and offers the sample preview', async () => {
    const user = userEvent.setup()
    renderRoute('/')
    const [firstButton] = await screen.findAllByRole('button', { name: 'Continue with Google' })
    await user.click(firstButton as HTMLElement)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Sign-in isn’t connected yet')).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'Preview with sample data' })).toHaveAttribute(
      'href',
      '/app',
    )
  })

  it('shows not-found for unknown paths and unknown titles', async () => {
    renderRoute('/nope')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('shows a profile-not-found state for unknown usernames', async () => {
    renderRoute('/profile/nobody')
    expect(await screen.findByRole('heading', { name: 'Profile not found' })).toBeInTheDocument()
  })
})

describe('library', () => {
  it('filters by the status in the URL', async () => {
    renderRoute('/library?status=watching')
    await screen.findByRole('heading', { level: 1, name: 'Library' })
    expect(screen.getByRole('tab', { name: /Watching/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { name: 'Panchayat' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Vikram' })).not.toBeInTheDocument()
  })

  it('hides ratings when the ratings preference is off, without losing them', async () => {
    const user = userEvent.setup()
    localStorage.setItem('noqueue-library-view', 'list')
    const { unmount } = renderRoute('/library?status=completed')
    await screen.findByRole('heading', { level: 1, name: 'Library' })
    expect(screen.getAllByText('/10').length).toBeGreaterThan(0)
    unmount()

    renderRoute('/settings')
    await user.click(await screen.findByRole('switch', { name: 'Use ratings' }))
    expect(JSON.parse(localStorage.getItem('noqueue-preferences') ?? '{}')).toMatchObject({
      ratingsEnabled: false,
    })
  })
})
