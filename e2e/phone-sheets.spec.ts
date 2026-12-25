/** Bottom sheets on a phone: nothing covers them and nothing runs off the side. */
import { expect, removeTitles, seedTitle, serviceDb, test } from './fixtures.ts'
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

test('a message on screen leaves an open sheet clear, and still works', async ({ person }) => {
  const who = await person('tos')
  const { page } = who
  await page.setViewportSize({ width: 375, height: 812 })
  const show = await seedShow({
    title: 'Toast Show',
    airDates: [30, 23, 16, 9].map((d) => daysAway(-d)),
  })
  seeded.push(show.mediaItemId)
  await standInCatalogue(page, { shows: [show] })
  const added = await who.db
    .from('library_entries')
    .insert({ user_id: who.id, media_item_id: show.mediaItemId, status: 'planned' })
    .select('id')
    .single()
  if (added.error) throw added.error
  await page.goto(`/title/${show.key}`)
  await page.getByRole('button', { name: 'Episode 1 watched' }).first().click()
  const offer = page.getByRole('button', { name: 'Mark Watching' })
  await expect(offer).toBeVisible()
  await page.getByRole('button', { name: 'More for episode 1', exact: true }).first().click()
  const sheet = page.locator('[data-slot=sheet-content]')
  await expect(sheet).toBeVisible()
  await page.waitForTimeout(600)

  const toast = await page.locator('[data-sonner-toast]').first().boundingBox()
  const box = await sheet.boundingBox()
  if (!toast || !box) throw new Error('The message or the sheet has gone')
  expect(toast.y + toast.height).toBeLessThanOrEqual(box.y)

  await offer.click()
  await expect
    .poll(async () => {
      const row = await who.db
        .from('library_entries')
        .select('status')
        .eq('id', added.data.id)
        .single()
      return row.data?.status
    })
    .toBe('watching')
  await expect(sheet).toBeVisible()
})

test('picking several titles fits a narrow phone', async ({ person }) => {
  const who = await person('fit')
  const { page } = who
  const ids: string[] = []
  for (let i = 1; i <= 10; i++)
    ids.push(
      await seedTitle({
        title: `An Extraordinarily Long Name for a Painted Film, Part ${i}`,
        category: 'anime',
        original_language: 'ja',
      }),
    )
  seeded.push(...ids)
  const added = await who.db
    .from('library_entries')
    .insert(ids.map((id) => ({ user_id: who.id, media_item_id: id, status: 'completed' as const })))
  if (added.error) throw added.error
  const made = await who.db
    .from('custom_collections')
    .insert({ user_id: who.id, name: 'Anime' })
    .select('id')
    .single()
  if (made.error) throw made.error
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 812 })
    await page.goto(`/collections/${made.data.id}`)
    await page.getByRole('button', { name: /^(Pick several|See all)/ }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()
    const furthest = await sheet.evaluate((el) =>
      Math.max(
        ...[...el.querySelectorAll('button, li, input')].map(
          (c) => c.getBoundingClientRect().right,
        ),
      ),
    )
    expect(furthest, `at ${width}`).toBeLessThanOrEqual(width)
  }
})
