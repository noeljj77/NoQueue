/** A double-click does one thing: what was under the pointer to begin with. */
import type { Locator, Page } from '@playwright/test'
import { expect, removeTitles, seedTitle, serviceDb, test, type Person } from './fixtures.ts'

const seeded: string[] = []
test.afterEach(async () => {
  const ids = seeded.splice(0)
  if (ids.length === 0) return
  await serviceDb().from('collection_items').delete().in('media_item_id', ids)
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await removeTitles(ids)
})

/** Two clicks on one spot, whatever is there by the second. */
async function clickTwice(page: Page, target: Locator, gap: number) {
  await target.scrollIntoViewIfNeeded()
  const box = await target.boundingBox()
  if (!box) throw new Error('Nothing on screen to click')
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  // On a busy computer the steps themselves take time, and too late is no longer a double-click.
  const start = Date.now()
  await page.mouse.click(x, y)
  await page.waitForTimeout(Math.max(0, gap - (Date.now() - start)))
  await page.mouse.move(x, y)
  await page.mouse.down({ clickCount: 2 })
  await page.mouse.up({ clickCount: 2 })
}

async function library(who: Person, count: number) {
  const ids: string[] = []
  for (let i = 1; i <= count; i++) ids.push(await seedTitle({ title: `Row Film ${i}` }))
  seeded.push(...ids)
  const added = await who.db
    .from('library_entries')
    .insert(ids.map((id) => ({ user_id: who.id, media_item_id: id, status: 'completed' as const })))
  if (added.error) throw added.error
  return ids
}

async function collection(who: Person, ids: string[] = []) {
  const made = await who.db
    .from('custom_collections')
    .insert({ user_id: who.id, name: 'Rows' })
    .select('id')
    .single()
  if (made.error) throw made.error
  if (ids.length > 0) {
    const filled = await who.db
      .from('collection_items')
      .insert(ids.map((id) => ({ collection_id: made.data.id, media_item_id: id })))
    if (filled.error) throw filled.error
  }
  const count = async () => {
    const items = await who.db
      .from('collection_items')
      .select('media_item_id')
      .eq('collection_id', made.data.id)
    return items.data?.length
  }
  return { url: `/collections/${made.data.id}`, count }
}

test('double-clicking in a collection adds or removes one title', async ({ person }) => {
  const who = await person('dbl')
  const { page } = who
  const ids = await library(who, 8)
  const { url, count } = await collection(who, ids.slice(0, 4))
  await page.goto(url)

  await test.step('adding', async () => {
    await page.getByRole('button', { name: 'Add titles' }).click()
    const rows = page.getByRole('dialog').getByRole('listitem')
    await expect(rows).toHaveCount(4)
    await page.waitForTimeout(600)
    await clickTwice(page, rows.first(), 400)
    await expect(rows).toHaveCount(3)
    await page.waitForTimeout(1000)
    expect(await count()).toBe(5)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
  })
  await test.step('removing', async () => {
    const bins = page.getByRole('button', { name: /^Remove Row Film/ })
    await expect(bins).toHaveCount(5)
    await page.waitForTimeout(600)
    await clickTwice(page, bins.first(), 400)
    await expect(bins).toHaveCount(4)
    await page.waitForTimeout(1000)
    expect(await count()).toBe(4)
  })
  await test.step('one after another still works', async () => {
    const bins = page.getByRole('button', { name: /^Remove Row Film/ })
    for (const left of [3, 2]) {
      await page.waitForTimeout(600)
      await bins.first().click()
      await expect(bins).toHaveCount(left)
    }
  })
})

test('double-clicking a button that opens a dialog leaves the dialog open', async ({ person }) => {
  const who = await person('dbo')
  const { page } = who
  await library(who, 6)
  const { url, count } = await collection(who)
  const dialog = page.getByRole('dialog')
  for (const gap of [100, 300]) {
    await page.goto('/collections')
    await clickTwice(page, page.getByRole('button', { name: 'New collection' }), gap)
    await page.waitForTimeout(400)
    await expect(dialog, `New collection, ${gap} ms`).toBeVisible()

    await page.goto(url)
    await clickTwice(page, page.getByRole('button', { name: 'Delete' }), gap)
    await page.waitForTimeout(400)
    await expect(dialog, `Delete, ${gap} ms`).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    // The one in the middle of an empty collection sits right where the list appears.
    await clickTwice(page, page.getByRole('button', { name: 'Add titles' }).last(), gap)
    await page.waitForTimeout(600)
    await expect(dialog, `Add titles, ${gap} ms`).toBeVisible()
    expect(await count()).toBe(0)
  }
})

test('double-clicking "Request to follow" sends one request', async ({ person }) => {
  const one = await person('ask')
  const two = await person('shy')
  const hidden = await two.db
    .from('profiles')
    .update({ profile_visibility: 'private' })
    .eq('id', two.id)
  if (hidden.error) throw hidden.error
  await one.page.goto(`/profile/${two.username}`)
  await clickTwice(one.page, one.page.getByRole('button', { name: 'Request to follow' }), 420)
  await one.page.waitForTimeout(1000)
  await expect(one.page.getByRole('button', { name: /Follow request sent/ })).toBeVisible()
})

test('people are found by username with or without the @', async ({ person }) => {
  const one = await person('ann')
  const two = await person('bea')
  const { page } = one
  await page.goto('/friends')
  const box = page.getByRole('searchbox', { name: 'Search people by username' })
  for (const typed of [two.username, `@${two.username}`]) {
    await box.fill(typed)
    await expect(page.getByRole('region', { name: 'People' }).getByRole('link')).toHaveCount(1)
    await box.fill('')
  }
  await page.goto(`/profile/@${two.username}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Bea Tester' })).toBeVisible()
})
