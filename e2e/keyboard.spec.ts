/** Getting around without a mouse: focus is never lost, never hidden, and arrows choose. */
import type { Page } from '@playwright/test'
import { expect, removeTitles, seedTitle, serviceDb, test, type Person } from './fixtures.ts'
import { daysAway, seedShow, standInCatalogue } from './standin.ts'

const seeded: string[] = []
test.afterEach(async () => {
  const ids = seeded.splice(0)
  if (ids.length === 0) return
  await serviceDb().from('collection_items').delete().in('media_item_id', ids)
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await removeTitles(ids)
})

test.use({ actionTimeout: 10_000 })

const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement
    if (!el || el === document.body) return 'nothing'
    return (el.getAttribute('aria-label') ?? (el as HTMLElement).innerText ?? '').trim()
  })

async function furnish(who: Person) {
  const ids: string[] = []
  for (let i = 1; i <= 5; i++) ids.push(await seedTitle({ title: `Key Film ${i}` }))
  seeded.push(...ids)
  const added = await who.db.from('library_entries').insert(
    ids.slice(0, 4).map((id) => ({
      user_id: who.id,
      media_item_id: id,
      status: 'completed' as const,
    })),
  )
  if (added.error) throw added.error
  const made = await who.db
    .from('custom_collections')
    .insert({ user_id: who.id, name: 'Keys' })
    .select('id')
    .single()
  if (made.error) throw made.error
  const filled = await who.db
    .from('collection_items')
    .insert(ids.slice(0, 3).map((id) => ({ collection_id: made.data.id, media_item_id: id })))
  if (filled.error) throw filled.error
  return { ids, collection: `/collections/${made.data.id}` }
}

/** Opens each dialog from its button by keyboard; Escape has to lead back to the button. */
test('closing a dialog returns focus to what opened it', async ({ person }) => {
  test.setTimeout(120_000)
  const who = await person('key')
  const { page } = who
  const { ids, collection } = await furnish(who)
  const lost: string[] = []
  await standInCatalogue(page)
  for (const { url, button } of [
    { url: '/settings', button: /^Delete account/ },
    { url: '/collections', button: /^New collection/ },
    { url: '/search', button: /^Can’t find it/ },
    { url: collection, button: /^Add titles/ },
    { url: collection, button: /^Edit$/ },
    { url: collection, button: /^Delete$/ },
    { url: `/title/${ids[0]}`, button: /^Edit entry/ },
    { url: `/title/${ids[3]}`, button: /^Add to collection/ },
    { url: `/profile/${who.username}`, button: /following$/ },
  ])
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(url)
      const opener = page.getByRole('main').getByRole('button', { name: button }).first()
      await opener.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.waitForTimeout(150)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
      await page.waitForTimeout(150)
      const back = await opener.evaluate((el) => el === document.activeElement)
      if (!back) lost.push(`${button} at ${width}: ${await focused(page)}`)
    }
  expect(lost).toEqual([])
})

test('focus stays close by when an action removes or replaces its button', async ({ person }) => {
  const who = await person('kep')
  const { page } = who
  const { ids, collection } = await furnish(who)

  await test.step('removing a title moves on to the next one', async () => {
    await page.goto(collection)
    await page.getByRole('button', { name: /^Remove Key Film 2/ }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: /^Remove Key Film 2/ })).toHaveCount(0)
    await expect.poll(() => focused(page)).toBe('Remove Key Film 3 from this collection')
  })
  await test.step('moving a title stays with it', async () => {
    await page.getByRole('button', { name: 'Move Key Film 3 up' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Move Key Film 3 up' })).toBeDisabled()
    await expect.poll(() => focused(page)).toBe('Move Key Film 3 down')
  })
  await test.step('saving a new entry', async () => {
    await page.goto(`/title/${ids[4]}`)
    await page.getByRole('button', { name: 'Add to library' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Add to library' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.getByRole('button', { name: /^Edit entry/ })).toBeVisible()
    await page.waitForTimeout(500)
    expect(await focused(page)).not.toBe('nothing')
  })
  await test.step('ticking an episode', async () => {
    const show = await seedShow({ title: 'Key Show', airDates: [1, 2, 3].map((d) => daysAway(-d)) })
    seeded.push(show.mediaItemId)
    await who.db
      .from('library_entries')
      .insert({ user_id: who.id, media_item_id: show.mediaItemId, status: 'watching' })
    await standInCatalogue(page, { shows: [show] })
    await page.goto(`/title/${show.key}`)
    const tick = page.getByRole('button', { name: 'Episode 1 watched' })
    await tick.focus()
    await page.keyboard.press('Enter')
    await expect(tick).toHaveAttribute('aria-pressed', 'true')
    await page.waitForTimeout(500)
    expect(await focused(page)).toBe('Episode 1 watched')

    await page.goto('/app')
    const seen = page
      .getByRole('main')
      .getByRole('button', { name: /^Seen it|^Mark|^Episode|^Start/ })
    await seen.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByText('2 of 3').first()).toBeVisible()
    await page.waitForTimeout(500)
    expect(await focused(page)).not.toBe('nothing')
  })
})

/** Tabs all the way round, noting any control that ends up behind a bar or off screen. */
async function hiddenStops(page: Page, stops: number) {
  const hidden: string[] = []
  for (let i = 0; i < stops; i++) {
    await page.keyboard.press('Tab')
    await page.waitForTimeout(60)
    const found = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement
      if (!el || el === document.body) return null
      const box = el.getBoundingClientRect()
      // A panel of results taller than the screen can't be shown whole.
      if (box.height > window.innerHeight / 2) return null
      const x = box.left + Math.min(box.width / 2, 40)
      const shows = [box.top + 3, box.bottom - 3].every((y) => {
        const top = document.elementFromPoint(x, y)
        return !!top && (el.contains(top) || top.contains(el))
      })
      return shows ? null : `${el.getAttribute('aria-label') ?? el.innerText ?? ''} ${el.id}`.trim()
    })
    if (found !== null) hidden.push(`stop ${i + 1}: ${found}`)
  }
  return hidden
}

test('the control in focus is never behind a bar, a header or a footer', async ({ person }) => {
  test.setTimeout(150_000)
  const who = await person('hid')
  const { page } = who
  await standInCatalogue(page)
  const { ids } = await furnish(who)
  const problems: Record<string, string[]> = {}
  const check = async (name: string, stops: number) => {
    const hidden = await hiddenStops(page, stops)
    if (hidden.length > 0) problems[name] = hidden
  }
  for (const [width, height] of [
    [375, 812],
    [667, 375],
  ] as const) {
    await page.setViewportSize({ width, height })
    const size = `${width}x${height}`
    await page.goto('/search')
    await page.getByRole('button', { name: 'Filters' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.waitForTimeout(300)
    await check(`Filters ${size}`, 16)
    await page.goto('/search')
    // The button moves when the results arrive, and again with the typefaces.
    await expect(page.getByRole('heading', { name: 'Nothing matches these filters' })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await page
      .getByRole('button', { name: /Add it by hand/ })
      .last()
      .click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.waitForTimeout(300)
    await check(`Add by hand ${size}`, 24)
    await page.goto(`/title/${ids[0]}`)
    await page.getByRole('button', { name: /^Edit entry/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.waitForTimeout(300)
    await check(`Edit entry ${size}`, 16)
    for (const path of ['/app', '/library', '/settings']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForTimeout(300)
      await check(`${path} ${size}`, 25)
    }
  }
  expect(problems).toEqual({})
})

test('the arrow keys choose between options', async ({ person }) => {
  const who = await person('arr')
  const { page } = who
  const { ids } = await furnish(who)
  await page.goto(`/title/${ids[0]}`)
  await page.getByRole('button', { name: /^Edit entry/ }).click()
  const status = page.getByRole('group', { name: 'Status' })
  await status.getByRole('radio', { name: 'Completed' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(status.getByRole('radio', { name: 'On hold' })).toBeFocused()
  await expect(status.getByRole('radio', { name: 'On hold' })).toBeChecked()
  await page.keyboard.press('ArrowLeft')
  await expect(status.getByRole('radio', { name: 'Completed' })).toBeChecked()
  // Tab only passes through.
  await page.keyboard.press('Tab')
  await expect(status.getByRole('radio', { name: 'Completed' })).toBeChecked()
})
