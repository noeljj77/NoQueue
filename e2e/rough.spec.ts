/** Awkward input and awkward moments: lost connections, odd addresses, very long or empty text. */
import type { Page } from '@playwright/test'
import { expect, removeTitles, seedTitle, serviceDb, test, type Person } from './fixtures.ts'
import { standInCatalogue } from './standin.ts'

test.use({ actionTimeout: 10_000 })

const seeded: string[] = []
test.afterEach(async () => {
  const ids = seeded.splice(0)
  if (ids.length === 0) return
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await removeTitles(ids)
})

async function film(who: Person, fields: Parameters<typeof seedTitle>[0], notes?: string) {
  const id = await seedTitle(fields)
  seeded.push(id)
  const { data, error } = await who.db
    .from('library_entries')
    .insert({ user_id: who.id, media_item_id: id, status: 'completed', review: notes ?? null })
    .select('id')
    .single()
  if (error) throw error
  return { id, entry: data.id }
}

const newCollection = async (who: Person, fields: { name: string; description?: string }) => {
  const { data, error } = await who.db
    .from('custom_collections')
    .insert({ user_id: who.id, ...fields })
    .select('id')
    .single()
  if (error) throw error
  return `/collections/${data.id}`
}

test('a save without a connection fails at once and never goes through later', async ({
  person,
}) => {
  const who = await person('off')
  const { page } = who
  const { id, entry } = await film(who, { title: 'Offline Film' })
  await page.goto(`/title/${id}`)
  await page.getByRole('button', { name: 'Edit entry' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Dropped' }).click()
  await page.context().setOffline(true)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('No connection. Check it and try again.')).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await page.context().setOffline(false)
  await page.waitForTimeout(2000)
  const row = await who.db.from('library_entries').select('status').eq('id', entry).single()
  expect(row.data?.status).toBe('completed')
})

test('reloading right after changing the showcase asks to wait, and saves it', async ({
  person,
}) => {
  const who = await person('rel')
  const { page } = who
  const entries: string[] = []
  for (let i = 0; i < 10; i++) entries.push((await film(who, { title: `Spine ${i}` })).entry)
  const made = await who.db.rpc('save_showcase', {
    shelves: [
      {
        name: 'Before',
        spines: entries.map((entry) => ({
          entry,
          color: '#235a8c',
          height: 80,
          lettering: 'both',
          face_out: false,
        })),
      },
    ],
  })
  if (made.error) throw made.error
  await page.goto('/showcase')
  const name = page.locator('input[value="Before"]')
  await expect(name).toBeVisible()
  const asked: string[] = []
  page.on('dialog', (dialog) => {
    asked.push(dialog.type())
    void dialog.dismiss()
  })
  await name.fill('After')
  // From the page itself: a reload that's turned down never finishes.
  await page.evaluate(() => {
    window.location.reload()
  })
  await expect.poll(() => asked).toEqual(['beforeunload'])
  await expect
    .poll(async () => {
      const { data } = await who.db.rpc('get_showcase', { target_username: who.username })
      return (data as { shelves: { name: string }[] }).shelves[0]?.name
    })
    .toBe('After')
  // Once it's stored nothing is asked.
  await page.waitForTimeout(500)
  await page.reload()
  await expect(page.locator('input[value="After"]')).toBeVisible()
  expect(asked).toHaveLength(1)
})

test('an episode number that can’t be right is explained', async ({ person }) => {
  const who = await person('num')
  const { page } = who
  const { id } = await film(who, { title: 'Numbered', kind: 'series' })
  await page.goto(`/title/${id}`)
  await page.getByRole('button', { name: 'Edit entry' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Up to…' }).click()
  const box = dialog.getByLabel('Last episode watched')
  for (const [typed, answer] of [
    ['', 'Which episode did you last watch?'],
    ['2.5', 'Type the episode’s number, like 12.'],
    ['-1', 'Type the episode’s number, like 12.'],
    ['6000', 'Up to 5,000 episodes can be marked.'],
  ] as const) {
    await box.fill(typed)
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog.getByRole('alert')).toHaveText(answer)
  }
  await expect(page.getByText('[object Object]')).toHaveCount(0)
})

test('a damaged address says there is nothing there', async ({ person }) => {
  const { page } = await person('bad')
  for (const [path, title] of [
    ['/collections/1234-cut-short', 'Collection not found'],
    ['/profile/%00', 'Profile not found'],
    ['/s/%00', 'Nothing to see here'],
  ] as const) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: title }), path).toBeVisible()
  }
})

test('long unbroken text never widens a page', async ({ person }) => {
  const who = await person('lng')
  const { page } = who
  await standInCatalogue(page)
  await page.setViewportSize({ width: 375, height: 812 })
  const long = 'w'.repeat(180)
  const { id } = await film(who, { title: long, overview: long }, long)
  const bio = await who.db.from('profiles').update({ bio: long }).eq('id', who.id)
  if (bio.error) throw bio.error
  const collection = await newCollection(who, { name: long.slice(0, 80), description: long })
  const wide: string[] = []
  const check = async (page: Page, where: string) => {
    await page.waitForTimeout(400)
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    if (over > 0) wide.push(`${where} by ${over}`)
  }
  for (const path of [
    `/title/${id}`,
    `/profile/${who.username}`,
    `/profile/${long}`,
    `/search?q=${long}`,
    '/library',
    collection,
  ]) {
    await page.goto(path)
    await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
    await check(page, path.replace(long, '…'))
  }
  await page.goto('/friends')
  await page.getByRole('searchbox').fill(long)
  await expect(page.getByText(/^Nobody’s username/)).toBeVisible()
  await check(page, '/friends')
  expect(wide).toEqual([])
})

test('a name nobody could see is refused', async ({ person }) => {
  const { page } = await person('inv')
  await page.goto('/collections')
  await page.getByRole('button', { name: 'New collection' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name', { exact: true }).fill('\u200B')
  await dialog.locator('button[type=submit]').click()
  await expect(dialog.getByText('Give it a name.')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.goto('/settings/profile')
  const name = page.getByLabel('Display name')
  await name.fill('\u200B')
  await name.press('Enter')
  await expect(page.getByText('Add a display name.')).toBeVisible()
})

test('a search is kept to the length the catalogue accepts', async ({ person }) => {
  const { page } = await person('lsr')
  await standInCatalogue(page)
  const sent: number[] = []
  page.on('request', (request) => {
    if (!request.url().includes('/catalog-search') || request.method() !== 'POST') return
    const body = request.postDataJSON() as { query?: string }
    if (body.query) sent.push(body.query.length)
  })
  await page.goto(`/search?q=${'film'.repeat(80)}`)
  await expect.poll(() => sent.length).toBeGreaterThan(0)
  await page.getByRole('main').getByRole('searchbox').fill('')
  await page.getByRole('main').getByRole('searchbox').pressSequentially('v'.repeat(210))
  await page.waitForTimeout(800)
  expect(Math.max(...sent)).toBeLessThanOrEqual(200)
})

test('adding by hand marks a missing title', async ({ person }) => {
  const { page } = await person('spc')
  await page.goto('/app')
  await page.getByRole('button', { name: 'Add manually' }).click()
  const dialog = page.getByRole('dialog')
  const title = dialog.getByLabel('Title', { exact: true })
  await title.fill('   ')
  await dialog.locator('button[type=submit]').click()
  await expect(dialog.getByText('Give it a title.')).toBeVisible()
  await expect(title).toBeFocused()
  await expect(title).toHaveAttribute('aria-invalid', 'true')
})

test('a description added by hand keeps its line breaks', async ({ person }) => {
  const { page } = await person('lin')
  await page.goto('/app')
  await page.getByRole('button', { name: 'Add manually' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Title', { exact: true }).fill(`Two Lines ${Date.now()}`)
  await dialog.getByLabel(/^Short description/).fill('First line\nSecond line')
  await dialog.locator('button[type=submit]').click()
  await expect(page).toHaveURL(/\/title\//)
  seeded.push(page.url().split('/').pop() as string)
  const words = page.getByText(/First line\s+Second line/)
  await expect(words).toBeVisible()
  expect(await words.evaluate((el) => (el as HTMLElement).innerText)).toBe(
    'First line\nSecond line',
  )
})

test('the open title on the landing shelf shows when it has focus', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  const poster = page.locator('.shelf-item[data-open] .shelf-poster')
  await expect(poster).toBeVisible()
  await page.waitForTimeout(1200)
  const before = await poster.screenshot()
  await page.locator('.shelf-item[data-open] .shelf-spine').focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(page.locator('.shelf-item[data-open] .shelf-spine')).toBeFocused()
  await page.waitForTimeout(700)
  expect((await poster.screenshot()).equals(before)).toBe(false)
})

test('the bottom bar’s names fit the narrowest phone', async ({ person }) => {
  const { page } = await person('nar')
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/app')
  await expect(page.locator('#tab-bar')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const cut = await page
    .locator('#tab-bar span.truncate')
    .evaluateAll((names) =>
      names.filter((n) => n.scrollWidth > n.clientWidth).map((n) => n.textContent),
    )
  expect(cut).toEqual([])
})

test('a page opened by its address starts at its top, and a reload keeps the place', async ({
  person,
}) => {
  const { page } = await person('top')
  await standInCatalogue(page)
  await page.setViewportSize({ width: 667, height: 375 })
  const at = () => page.evaluate(() => Math.round(window.scrollY))
  const settings = page.getByRole('heading', { name: 'Settings', level: 1 })
  await page.goto('/settings')
  await expect(settings).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 400))
  await expect.poll(at).toBe(400)
  await page.reload()
  await expect(settings).toBeAttached()
  // Firefox can end up a pixel or two away.
  await expect.poll(async () => Math.abs((await at()) - 400)).toBeLessThan(10)

  await page.goto('/search')
  await expect(page.getByRole('heading', { name: 'Nothing matches these filters' })).toBeVisible()
  await page.waitForTimeout(500)
  expect(await at()).toBe(0)

  // Back is a return; its address again is a fresh start.
  await page.goBack()
  await expect(settings).toBeAttached()
  // Firefox can end up a pixel or two away.
  await expect.poll(async () => Math.abs((await at()) - 400)).toBeLessThan(10)
  await page.goto('/search')
  await page.goto('/settings')
  await expect(settings).toBeVisible()
  await page.waitForTimeout(500)
  expect(await at()).toBe(0)
})

test('Back on a page opened by its address stays in the app', async ({ person }) => {
  const { page } = await person('bck')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/about')
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/you$/)
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page).toHaveURL(/\/settings$/)
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL(/\/you$/)
})
