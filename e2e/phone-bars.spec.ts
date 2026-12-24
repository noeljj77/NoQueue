/** The phone's pinned bars stay on the edges of the screen when iOS misplaces them. */
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

interface FakeView extends EventTarget {
  offsetTop: number
  height: number
  scale: number
}

/** Reports the visible area as an iPhone would: moved down the page, or shortened by the keyboard. */
async function show(page: Page, view: { offsetTop?: number; keyboard?: number; scale?: number }) {
  await page.evaluate(({ offsetTop = 0, keyboard = 0, scale = 1 }) => {
    const fake = window.visualViewport as unknown as FakeView
    Object.assign(fake, { offsetTop, scale, height: window.innerHeight - keyboard })
    fake.dispatchEvent(new Event('scroll'))
  }, view)
}

test('the bars stay on screen after an iPhone keyboard closes', async ({ person }) => {
  const { page } = await person('bar')
  await page.setViewportSize({ width: 390, height: 740 })
  await page.addInitScript(() => {
    const fake = Object.assign(new EventTarget(), {
      offsetTop: 0,
      offsetLeft: 0,
      height: window.innerHeight,
      width: window.innerWidth,
      scale: 1,
    })
    Object.defineProperty(window, 'visualViewport', { value: fake, configurable: true })
  })
  await page.goto('/settings')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  const bar = page.locator('#tab-bar')
  const header = page.locator('[data-phone-header]')
  const top = async (it: typeof bar) => await it.evaluate((el) => el.getBoundingClientRect().top)
  const barAt = await top(bar)
  const headerAt = await top(header)
  const moved = async () => [
    Math.round((await top(bar)) - barAt),
    Math.round((await top(header)) - headerAt),
  ]

  await test.step('left out of step once the keyboard has gone', async () => {
    await show(page, { offsetTop: 200 })
    await expect.poll(moved).toEqual([200, 200])
  })
  await test.step('nothing moves while typing or zoomed in', async () => {
    await show(page, { offsetTop: 200, keyboard: 300 })
    await expect.poll(moved).toEqual([0, 0])
    await show(page, { offsetTop: 200, scale: 2 })
    await expect.poll(moved).toEqual([0, 0])
  })
  await test.step('back to normal when the phone is', async () => {
    await show(page, { offsetTop: 200 })
    await expect.poll(moved).toEqual([200, 200])
    await show(page, {})
    await expect.poll(moved).toEqual([0, 0])
  })
})
