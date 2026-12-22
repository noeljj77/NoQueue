/** Every main dialog fits the window with its buttons in view, on laptops and as a sheet on phones. */
import type { Locator, Page } from '@playwright/test'
import { expect, removeTitles, seedTitle, serviceDb, test, type Person } from './fixtures.ts'
import { daysAway, find, seedShow, standInCatalogue } from './standin.ts'

const seeded: string[] = []
test.afterEach(async () => {
  const ids = seeded.splice(0)
  if (ids.length === 0) return
  await serviceDb().from('collection_items').delete().in('media_item_id', ids)
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await removeTitles(ids)
})

/** A library with a show, some finished anime films, and an empty collection they fit. */
async function furnish(who: Person) {
  const show = await seedShow({
    title: 'Sweeping Drama',
    airDates: Array.from({ length: 12 }, (_, i) => daysAway(-100 + i)),
  })
  seeded.push(show.mediaItemId)
  const films: string[] = []
  for (let i = 1; i <= 10; i++)
    films.push(
      await seedTitle({
        title: `Painted Film ${i}`,
        category: 'anime',
        original_language: 'ja',
        release_year: 2000 + i,
      }),
    )
  seeded.push(...films)
  const entries = await who.db.from('library_entries').insert([
    { user_id: who.id, media_item_id: show.mediaItemId, status: 'watching' as const },
    ...films.map((id) => ({
      user_id: who.id,
      media_item_id: id,
      status: 'completed' as const,
    })),
  ])
  if (entries.error) throw entries.error
  const collection = await who.db
    .from('custom_collections')
    .insert({ user_id: who.id, name: 'Anime' })
    .select('id')
    .single()
  if (collection.error) throw collection.error
  return { show, collection: `/collections/${collection.data.id}` }
}

/** The open dialog is inside the window, and its buttons sit at its bottom edge. */
async function expectSettled(page: Page, name: string) {
  const dialog = page.getByRole('dialog').last()
  await expect(dialog, name).toBeVisible()
  await expect
    .poll(
      () =>
        dialog.evaluate((el) => {
          const box = el.getBoundingClientRect()
          const footer = el
            .querySelector('[data-slot=dialog-footer], [data-slot=drawer-footer]')
            ?.getBoundingClientRect()
          return {
            inside: box.top >= -1 && box.bottom <= window.innerHeight + 1,
            footerAtBottom: !footer || Math.abs(box.bottom - footer.bottom) <= 2,
          }
        }),
      { message: name },
    )
    .toEqual({ inside: true, footerAtBottom: true })
}

for (const { device, viewport } of [
  { device: 'a short laptop window', viewport: { width: 1280, height: 620 } },
  { device: 'a phone', viewport: { width: 390, height: 740 } },
])
  test(`dialogs fit ${device} on a scrolled page`, async ({ person }) => {
    test.setTimeout(120_000)
    const who = await person('dia')
    const { page } = who
    await page.setViewportSize(viewport)
    const { show, collection } = await furnish(who)
    await standInCatalogue(page, { shows: [show] })

    async function check(name: string, path: string | null, button: () => Locator) {
      await test.step(name, async () => {
        if (path) await page.goto(path)
        await expect(button(), name).toBeVisible()
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
        await button().click()
        await expectSettled(page, name)
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog'), name).toHaveCount(0)
      })
    }
    const named = (name: string | RegExp) => () =>
      page.getByRole('button', { name, exact: typeof name === 'string' }).first()

    await check('new collection', '/collections', named('New collection'))
    await check('edit collection', collection, named('Edit'))
    await check('delete collection', collection, named('Delete'))
    await check('add titles to a collection', collection, named('Add titles'))
    await check('pick several', collection, named('Pick several'))
    await check('edit entry', `/title/${show.key}`, named('Edit entry'))
    await check('add to a collection', `/title/${show.key}`, named(/^(Add to collection|In \d+ )/))
    if (viewport.width < 640)
      await check('an episode’s actions', `/title/${show.key}`, named(/^More for episode/))
    await check('add by hand', '/search?q=nothing', named(/Add it by hand/))
    await check('library filters', '/library', named(/^Filter/))
    await check('showcase titles', '/showcase', named(/^Add titles/))
    await check('share the showcase', null, named(/^Share/))
    await check('delete account', '/settings', named('Delete account'))
    await check('followers', `/profile/${who.username}`, named(/follower/))
    await check('banner', '/settings/profile', named('Use a backdrop from your library'))
  })

test('several library titles go into a collection at once', async ({ person }) => {
  const who = await person('sev')
  const { page } = who
  const { collection } = await furnish(who)
  await standInCatalogue(page)
  await page.goto(collection)
  await page.getByRole('button', { name: 'Pick several' }).click()
  const dialog = page.getByRole('dialog')
  const boxes = dialog.getByRole('list', { name: 'Titles to add' }).getByRole('checkbox')
  await expect(boxes).toHaveCount(10)
  await boxes.filter({ hasText: 'Painted Film 2' }).click()
  // A tick stays while the list is filtered.
  await dialog.getByRole('searchbox').fill('film 5')
  await expect(boxes).toHaveCount(1)
  await boxes.click()
  await dialog.getByRole('button', { name: 'Add 2' }).click()
  await expect(page.getByText('Added 2 titles')).toBeVisible()
  await expect(dialog).toHaveCount(0)
  const { data } = await who.db.from('collection_items').select('media_items(title)')
  const titles = (data ?? []).map((row) => (row.media_items as unknown as { title: string }).title)
  expect(titles.sort()).toEqual(['Painted Film 2', 'Painted Film 5'])
})

test('a collection suggests from the library and new finds', async ({ person }) => {
  const who = await person('fin')
  const { page } = who
  const { collection } = await furnish(who)
  await standInCatalogue(page, { suggestions: [find('Unseen Film'), find('Painted Film 1')] })
  await page.goto(collection)
  const suggestions = page.getByRole('region', { name: 'For this collection' })
  await expect(suggestions.getByRole('heading', { name: 'Unseen Film' })).toBeVisible()
  // The show isn't anime, so the name rules it out.
  await expect(suggestions.getByText('Sweeping Drama')).toHaveCount(0)
  const add = suggestions.getByRole('button', { name: /^Add ?: Painted Film 3$/ })
  await add.click()
  await expect(page.getByText('Added “Painted Film 3”')).toBeVisible()
  await expect(add).toHaveCount(0)
})
