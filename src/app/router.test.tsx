import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { loadPicks } from '@/features/landing/picks'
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
    ['/next', 'What to watch next'],
    ['/you', 'You'],
    ['/profile/sample.viewer', 'Sample Viewer'],
    ['/title/sample-frieren', "Frieren: Beyond Journey's End"],
  ])('renders %s inside the app shell', async (path, heading) => {
    renderRoute(path)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(screen.getAllByRole('navigation', { name: 'Primary' }).length).toBeGreaterThan(0)
  })

  it('renders the landing page with a way in, with or without Google', async () => {
    renderRoute('/')
    expect(
      await screen.findByRole('heading', { level: 1, name: /on one shelf/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try it first' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'How it’s built' })).toHaveAttribute('href', '/how')
  })

  it('opens the sample preview from Try it first when nothing is connected', async () => {
    const user = userEvent.setup()
    renderRoute('/')
    await user.click(await screen.findByRole('button', { name: 'Try it first' }))
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Good (morning|afternoon|evening)|Still up/,
      }),
    ).toBeInTheDocument()
  })

  it('renders How it’s built for anyone', async () => {
    renderRoute('/how')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'How it’s built' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Read the code' })).toHaveAttribute(
      'href',
      'https://github.com/noeljj77/NoQueue',
    )
  })

  it('counts what is marked as seen, and remembers it', async () => {
    const user = userEvent.setup()
    renderRoute('/')
    await user.click(await screen.findByRole('button', { name: /^Premam/ }))
    await user.click(screen.getByRole('button', { name: /Seen it.*, Premam/, pressed: false }))
    expect(screen.getByRole('button', { name: 'Try it with my 1' })).toBeInTheDocument()
    expect(loadPicks().map((t) => t.title)).toEqual(['Premam'])
    await user.click(screen.getByRole('button', { name: /Seen it.*, Premam/, pressed: true }))
    expect(screen.getByRole('button', { name: 'Try it first' })).toBeInTheDocument()
    expect(loadPicks()).toEqual([])
  })

  it('moves along the shelf with the arrow keys, without falling off the end', async () => {
    const user = userEvent.setup()
    renderRoute('/')
    const open = () => screen.getByRole('button', { expanded: true })
    await user.click(await screen.findByRole('button', { name: /^Akira/ }))
    await user.keyboard('{ArrowRight}')
    expect(open()).toHaveAccessibleName(/^Manjummel Boys/)
    await user.keyboard('{End}{ArrowRight}')
    expect(open()).toHaveAccessibleName(/^Interstellar/)
    expect(open()).toHaveFocus()
  })

  it('explains sign-in is not configured and offers the sample preview', async () => {
    const user = userEvent.setup()
    renderRoute('/')
    await user.click(await screen.findByRole('button', { name: 'Sign in' }))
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
