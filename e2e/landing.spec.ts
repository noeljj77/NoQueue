/** The shelf: usable before an account, and what's marked there arrives in the library. */
import { expect, scan, test, type Person } from './fixtures.ts'

const PREMAM = 'tmdb-movie-341895'
const SEVERANCE = 'tmdb-tv-95396'
const pick = (who: Person, ids: string[]) =>
  who.page.addInitScript((value) => {
    // Once, as if marked before signing in; later visits must not bring them back.
    if (sessionStorage.getItem('picked')) return
    sessionStorage.setItem('picked', '1')
    localStorage.setItem('noqueue-picks', value)
  }, JSON.stringify(ids))
const kept = (who: Person) => who.page.evaluate(() => localStorage.getItem('noqueue-picks'))
const entries = async (who: Person) =>
  (
    await who.db
      .from('library_entries')
      .select('status, visibility, rating, media_items(title), episode_progress(season_number)')
  ).data ?? []

for (const [width, height] of [
  [360, 740],
  [768, 1024],
  [1280, 600],
  [1920, 1080],
] as const)
  test(`the shelf fits ${width} by ${height}, with every spine readable`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(800)
    const found = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      cut: [...document.querySelectorAll<HTMLElement>('.shelf-item:not([data-open])')]
        .filter((item) => {
          const text = item.querySelector('.shelf-lettering')?.getBoundingClientRect()
          const box = item.getBoundingClientRect()
          return !text || text.bottom > box.bottom || text.width > box.width
        })
        .map((item) => item.textContent),
    }))
    expect(found).toEqual({ overflow: 0, cut: [] })
    expect(await scan(page)).toEqual([])
  })

test('marking titles works by mouse and by keyboard, and survives a reload', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: /^Akira/ }).hover()
  await page.getByRole('button', { name: /Seen it.*, Akira/ }).click()
  // From here on by keyboard alone, the mouse out of the way of spines that move.
  await page.mouse.move(0, 0)
  await page.getByRole('button', { name: /^Akira/ }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: /Seen it.*, Manjummel Boys/ })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: 'Try it with my 2' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Try it with my 2' })).toBeVisible()
})

test('the poster a mouse opens stays under the mouse', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await page.waitForTimeout(1500)
  // Opening one moves the others: they must not slide under the cursor and open in turn.
  for (const name of [/^Kumbalangi/, /^Interstellar/, /^Dangal/, /^Frieren/]) {
    const spine = page.getByRole('button', { name })
    await spine.hover()
    await page.waitForTimeout(900)
    await page.mouse.move(0, 0)
    await expect(spine).toHaveAttribute('aria-expanded', 'true')
  }
})

for (const width of [390, 700, 900, 1023])
  test(`at ${width}px, where the shelf scrolls, only a click opens a spine`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await page.waitForTimeout(1500)
    const opened = () => page.locator('.shelf-item[data-open]').getAttribute('data-id')
    for (const name of [/^Akira/, /^Dune/, /^Vikram/, /^Frieren/, /^Dangal/]) {
      const spine = page.getByRole('button', { name })
      await spine.evaluate((el) => {
        const item = el.parentElement as HTMLElement
        item.parentElement?.scrollTo({ left: item.offsetLeft - 60, behavior: 'instant' })
      })
      const box = await spine.boundingBox()
      if (!box) throw new Error('not drawn')
      // Opening scrolls the shelf. On hover, that would slide the next spine under the
      // mouse, open it too, and run away to the end.
      const before = await opened()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.waitForTimeout(300)
      expect(await opened()).toBe(before)
      await page.mouse.down()
      await page.waitForTimeout(90)
      await page.mouse.up()
      await page.waitForTimeout(900)
      await expect(spine).toHaveAttribute('aria-expanded', 'true')
    }
  })

test(
  'picks arrive in the library as completed and private, episodes and all',
  { tag: '@catalog' },
  async ({ person }) => {
    test.setTimeout(90_000)
    const who = await person('ivy')
    await pick(who, [PREMAM, SEVERANCE])
    await who.page.goto('/app')
    await expect(who.page.getByText('2 titles added to your library')).toBeVisible({
      timeout: 45_000,
    })
    const saved = await entries(who)
    expect(saved.map((e) => e.media_items?.title).sort()).toEqual(['Premam', 'Severance'])
    for (const e of saved) expect(e).toMatchObject({ status: 'completed', visibility: 'private' })
    expect(
      saved.find((e) => e.media_items?.title === 'Severance')?.episode_progress.length,
    ).toBeGreaterThanOrEqual(19)
    expect(await kept(who)).toBeNull()
    // The page shows them without a reload, and reloading adds nothing more.
    await who.page.goto('/library')
    await expect(who.page.getByRole('heading', { name: 'Premam' })).toBeVisible()
    await who.page.waitForTimeout(1500)
    expect(await entries(who)).toHaveLength(2)
  },
)

test(
  'a pick already in the library is left exactly as it is',
  { tag: '@catalog' },
  async ({ person }) => {
    test.setTimeout(90_000)
    const who = await person('jon')
    await who.page.goto(`/title/${PREMAM}`)
    await who.page.getByRole('button', { name: 'Add to library' }).click({ timeout: 30_000 })
    const dialog = who.page.getByRole('dialog')
    await dialog.getByRole('radio', { name: 'Dropped' }).click()
    await dialog.getByRole('radio', { name: '4 out of 10' }).click()
    await dialog.locator('button[type=submit]').click()
    await expect(dialog).toBeHidden({ timeout: 30_000 })
    const before = await entries(who)
    expect(before).toMatchObject([{ status: 'dropped', rating: 4 }])
    await pick(who, [PREMAM])
    await who.page.goto('/app')
    await expect.poll(() => kept(who), { timeout: 30_000 }).toBeNull()
    expect(await entries(who)).toEqual(before)
  },
)

test(
  'a pick that fails is kept, with nothing half saved, and can be tried again',
  { tag: '@catalog' },
  async ({ person }) => {
    test.setTimeout(120_000)
    const who = await person('kit')
    await pick(who, [SEVERANCE])
    await who.page.route('**/rpc/set_watched_so_far', (route) => route.abort())
    await who.page.goto('/app')
    await expect(who.page.getByText('Couldn’t add Severance')).toBeVisible({ timeout: 45_000 })
    expect(await entries(who)).toEqual([])
    expect(await kept(who)).toContain(SEVERANCE)
    await who.page.unroute('**/rpc/set_watched_so_far')
    await who.page.getByRole('button', { name: 'Try again' }).click()
    await expect(who.page.getByText('Severance added to your library')).toBeVisible({
      timeout: 45_000,
    })
    expect(await kept(who)).toBeNull()
  },
)

test('a poster that will not load leaves the title in its place', async ({ page }) => {
  await page.route('https://image.tmdb.org/**', (route) => route.abort())
  await page.goto('/')
  // Opened without the mouse, whose arrival already opens it in some browsers.
  await page.getByRole('button', { name: /^Akira/ }).focus()
  await expect(page.locator('.shelf-poster').getByText('Akira')).toBeVisible()
  await expect(page.locator('.shelf-poster img')).toBeHidden()
})

test('the shelf reads no one’s data', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (r) => {
    if (/\/(rest|functions)\/v1\//.test(r.url())) asked.push(r.url())
  })
  await page.goto('/')
  await expect(page.getByRole('list', { name: 'A shelf of films and series' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(asked).toEqual([])
})
