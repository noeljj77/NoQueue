/** The two jobs: have I watched this, and showing friends the library. */
import { expect, removeTitles, seedTitle, serviceDb, test } from './fixtures.ts'

const seeded: string[] = []
test.afterEach(async () => {
  const ids = seeded.splice(0)
  if (ids.length === 0) return
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await removeTitles(ids)
})

test('search says what has been watched', { tag: '@catalog' }, async ({ person }) => {
  const { page } = await person('wes')
  await page.goto('/title/tenrai-anime-52991')
  await page.getByRole('button', { name: 'Add to library' }).click({ timeout: 30_000 })
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Completed' }).click()
  await dialog.locator('button[type=submit]').click()
  await expect(dialog).toBeHidden({ timeout: 30_000 })

  await page.goto('/search?q=frieren')
  const results = page.locator('#main article')
  const exact = results.filter({ has: page.locator('a[href="/title/tenrai-anime-52991"]') })
  await expect(exact.getByText('Completed', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(exact.getByText('28 of 28 episodes')).toBeVisible()
  // TMDB lists the same show: it says so without claiming they're one title.
  await expect(page.getByText('Looks like one you have: Completed')).toBeVisible()

  // Something never added carries no status.
  await page.goto('/search?q=severance')
  await expect(page.locator('a[href="/title/tmdb-tv-95396"]')).toBeVisible({ timeout: 30_000 })
  await expect(results.getByText(/^(Completed|Watching|Watchlist)$/)).toHaveCount(0)
})

test('one tap from search says it has been seen', { tag: '@catalog' }, async ({ person }) => {
  const { page } = await person('sid')
  await page.goto('/search?q=frieren')
  const card = page
    .locator('#main article')
    .filter({ has: page.locator('a[href="/title/tenrai-anime-52991"]') })
  await card.getByRole('button', { name: /^Seen it/ }).click({ timeout: 30_000 })
  await expect(card.getByText('Completed', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(card.getByText('28 of 28 episodes')).toBeVisible()
  await expect(card.getByRole('button', { name: /^Seen it/ })).toHaveCount(0)
  // The other catalogue's listing of it no longer offers to add it again.
  await expect(page.getByText('Looks like one you have: Completed')).toBeVisible()
  await expect(page.getByText('Only you can see it.')).toBeVisible()
})

test(
  'the plus on a search result puts it on the watchlist',
  { tag: '@catalog' },
  async ({ person }) => {
    const { page, db, id } = await person('wren')
    await page.goto('/search?q=severance')
    const card = page
      .locator('#main article')
      .filter({ has: page.locator('a[href="/title/tmdb-tv-95396"]') })
    await card.getByRole('button', { name: /^Add to watchlist/ }).click({ timeout: 30_000 })
    await expect(card.getByText('Watchlist', { exact: true })).toBeVisible({ timeout: 30_000 })
    await expect(card.getByRole('button', { name: /^Add to watchlist/ })).toHaveCount(0)
    await expect(page.getByText(/^Severance · Watchlist$/)).toBeVisible()
    const { data } = await db.from('library_entries').select('status').eq('user_id', id)
    expect(data).toEqual([{ status: 'planned' }])
    const { count } = await db
      .from('watch_events')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', id)
    expect(count).toBe(0)
  },
)

test(
  'Back from a title returns to the same place in the results',
  { tag: '@catalog' },
  async ({ person }) => {
    const { page } = await person('vic')
    await page.goto('/search?q=harry')
    const cards = page.locator('#main article')
    await expect(cards.first()).toBeVisible({ timeout: 30_000 })
    const before = await cards.count()
    await page.getByRole('button', { name: 'Load more' }).click()
    await expect.poll(() => cards.count(), { timeout: 30_000 }).toBeGreaterThan(before)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight - 1500))
    const place = await page.evaluate(() => window.scrollY)
    expect(place).toBeGreaterThan(1000)
    const href = await page.evaluate(
      () =>
        [...document.querySelectorAll('#main article a[href^="/title/"]')]
          .find((a) => a.getBoundingClientRect().top > 150)
          ?.getAttribute('href') ?? '',
    )
    await page.locator(`#main a[href="${href}"]`).click()
    await expect(page).toHaveURL(href)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    await page.goBack()
    await expect(page).toHaveURL(/\/search\?q=harry$/)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(place - 200)
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(place + 200)
  },
)

test('a film shows its whole series, ready to add', { tag: '@catalog' }, async ({ person }) => {
  const { page, db, id } = await person('una')
  await page.goto('/title/tmdb-movie-671')
  const series = page.getByRole('region', { name: 'Harry Potter Collection' })
  await expect(series.getByRole('listitem')).toHaveCount(8, { timeout: 30_000 })
  await expect(series.getByRole('listitem').first()).toContainText('This one')
  await expect(series.getByRole('listitem').last()).toContainText('Deathly Hallows: Part 2')
  await expect(page.getByRole('region', { name: 'More like this' })).toBeVisible()

  const second = series.getByRole('listitem').nth(1)
  await second.getByRole('button', { name: /^Add to watchlist/ }).click()
  await expect(second.getByText('Watchlist', { exact: true })).toBeVisible({ timeout: 30_000 })
  const { data } = await db.from('library_entries').select('status').eq('user_id', id)
  expect(data).toEqual([{ status: 'planned' }])

  // The next film opens at its top.
  await second.getByRole('link').click()
  await expect(page).toHaveURL('/title/tmdb-movie-672')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test(
  'a language or a name in the search box finds what fits it',
  { tag: '@catalog' },
  async ({ person }) => {
    const { page } = await person('lia')
    const heading = page.locator('#results-heading')
    await page.goto('/search?q=malayalam')
    await expect(heading).toHaveText('Popular films & series in Malayalam', { timeout: 30_000 })
    await expect(page.locator('#main article').first()).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Search the words instead' }).click()
    await expect(heading).toHaveText('Results for “malayalam”')

    await page.goto('/search?q=mohanlal')
    await page.getByRole('button', { name: /^Mohanlal Actor$/ }).click({ timeout: 30_000 })
    await expect(heading).toHaveText('With Mohanlal')
    await expect(page.locator('#main article h3', { hasText: /^Drishyam$/ })).toBeVisible({
      timeout: 30_000,
    })
    await page.getByRole('radio', { name: 'Series' }).click()
    await expect(page.locator('#main article h3', { hasText: /^Drishyam$/ })).toHaveCount(0)
    // Filters change the same history entry, so one step back is the search again.
    await page.goBack()
    await expect(heading).toHaveText('Results for “mohanlal”')
  },
)

test('it can go on a phone’s home screen', async ({ person }) => {
  const { page } = await person('ola')
  await page.goto('/settings')
  await expect(page.getByRole('region', { name: 'On your phone' })).toContainText(
    'Add to Home Screen',
  )
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()
  expect(manifest).toMatchObject({ name: 'NoQueue', start_url: '/app', display: 'standalone' })
  for (const href of [
    '/apple-touch-icon.png',
    ...manifest.icons.map((i: { src: string }) => i.src),
  ]) {
    const icon = await page.request.get(href)
    expect(icon.headers()['content-type']).toBe('image/png')
  }
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    'href',
    '/apple-touch-icon.png',
  )
})

test('a friend can browse everything shared, and nothing else', async ({ person }) => {
  const owner = await person('xan')
  const friend = await person('yara')
  await owner.db.from('profiles').update({ profile_visibility: 'public' }).eq('id', owner.id)
  const add = async (
    fields: Parameters<typeof seedTitle>[0],
    visibility: 'public' | 'private' = 'public',
  ) => {
    const id = await seedTitle(fields)
    seeded.push(id)
    const { error } = await owner.db
      .from('library_entries')
      .insert({ user_id: owner.id, media_item_id: id, status: 'completed', visibility })
    if (error) throw error
  }
  const anime = { kind: 'series', category: 'anime' } as const
  for (let i = 1; i <= 26; i++)
    await add({ title: `Shelf Film ${String(i).padStart(2, '0')}`, original_language: 'ml' })
  await add({ ...anime, title: 'Shelf Anime', original_language: 'ja' })
  await add({ ...anime, title: 'Hidden Anime', original_language: 'ko' }, 'private')

  const { page } = friend
  await page.goto(`/profile/${owner.username}`)
  const shelf = page.getByRole('region', { name: 'Library' })
  await expect(shelf.getByRole('radio', { name: 'All 27' })).toBeVisible()
  await expect(shelf.getByRole('listitem')).toHaveCount(24)
  await shelf.getByRole('button', { name: 'Show all 27' }).click()
  await expect(shelf.getByRole('listitem')).toHaveCount(27)
  await shelf.getByRole('radio', { name: 'Anime 1' }).click()
  await expect(shelf.getByRole('listitem')).toHaveCount(1)
  await shelf.getByRole('radio', { name: /^All/ }).click()
  await shelf.getByLabel('Language').selectOption('ja')
  await expect(shelf.getByRole('heading', { name: 'Shelf Anime' })).toBeVisible()
  await expect(shelf.getByRole('listitem')).toHaveCount(1)
  // Not even its language gives the private one away.
  await expect(shelf.getByText('Korean')).toHaveCount(0)
  await expect(page.getByText('Hidden Anime')).toHaveCount(0)
})
