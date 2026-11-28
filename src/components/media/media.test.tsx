import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ProgressFilament } from '@/components/media/ProgressFilament'
import { TitlePair } from '@/components/media/TitlePair'
import { EpisodeGridDemo } from '@/features/landing/EpisodeGridDemo'

describe('TitlePair', () => {
  it('shows the original-script title beneath, tagged with its language', () => {
    render(
      <TitlePair media={{ title: 'Premam', originalTitle: 'പ്രേമം', originalLanguage: 'ml' }} />,
    )
    expect(screen.getByRole('heading', { name: 'Premam' })).toBeInTheDocument()
    expect(screen.getByText('പ്രേമം')).toHaveAttribute('lang', 'ml')
  })

  it('omits the original title when it matches the title', () => {
    render(
      <TitlePair media={{ title: 'Vikram', originalTitle: 'Vikram', originalLanguage: 'ta' }} />,
    )
    expect(screen.getAllByText('Vikram')).toHaveLength(1)
  })
})

describe('ProgressFilament', () => {
  it('shows a progress bar when the total is known', () => {
    render(<ProgressFilament progress={{ season: 1, episode: 18, watched: 17, total: 28 }} />)
    expect(screen.getByRole('progressbar', { name: '17 of 28 episodes' })).toBeInTheDocument()
    expect(screen.getByText('S1 · E18')).toBeInTheDocument()
  })

  it('shows a count, not a percentage, when the total is unknown', () => {
    render(<ProgressFilament progress={{ season: 2, episode: 3, watched: 11, total: null }} />)
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.getByText('11 episodes watched')).toBeInTheDocument()
  })
})

describe('EpisodeGridDemo', () => {
  it('counts a rewatch as a watch but not as a new unique episode', async () => {
    const user = userEvent.setup()
    render(<EpisodeGridDemo />)
    const unique = () => screen.getByText('Unique episodes').nextElementSibling?.textContent
    const watches = () => screen.getByText('Total watches').nextElementSibling?.textContent
    expect(unique()).toBe('17 of 28')
    expect(watches()).toBe('19')

    // Episode 18 is unwatched: first tap watches it.
    await user.click(screen.getByRole('button', { name: 'Episode 18, not watched' }))
    expect(unique()).toBe('18 of 28')
    expect(watches()).toBe('20')

    // Second tap is a rewatch: watches go up, unique does not.
    await user.click(screen.getByRole('button', { name: 'Episode 18, watched' }))
    expect(unique()).toBe('18 of 28')
    expect(watches()).toBe('21')
  })
})
