import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { Shelf, type ShelfItem } from './Shelf'

const item = (id: string, language: string): ShelfItem => ({
  id,
  title: id,
  originalTitle: null,
  language,
  posterUrl: `https://image.example/${id}.jpg`,
  color: '#222222',
})

it('lays other languages down, and skips them with the arrow keys', async () => {
  const user = userEvent.setup()
  render(
    <Shelf
      label="Shelf"
      items={[item('One', 'ml'), item('Two', 'en'), item('Three', 'ml')]}
      language="ml"
      seen={new Set()}
      onToggleSeen={() => undefined}
    />,
  )
  expect(screen.getByRole('button', { name: /^Two/ })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: /^One/ }))
  await user.keyboard('{ArrowRight}')
  expect(screen.getByRole('button', { expanded: true })).toHaveAccessibleName(/^Three/)
})
