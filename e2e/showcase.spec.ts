/** The showcase: unlocking, arranging by mouse, touch and keyboard, and who can look. */
import { expect, removeTitles, scan, serviceDb, test, type Person } from './fixtures.ts'

const seeded: string[] = []
test.afterEach(async () => {
  const ids = seeded.splice(0)
  if (ids.length === 0) return
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await removeTitles(ids)
})

const NAMES = [
  'Alpha',
  'Bravo',
  'Charlie',
  'Delta',
  'Echo',
  'Foxtrot',
  'Golf',
  'Hotel',
  'India',
  'Juliet',
  'Kilo',
]

/** Finished titles in a library, straight into the database. Returns entry ids. */
async function finish(
  who: Person,
  count: number,
  visibility: 'public' | 'followers' | 'private' = 'public',
) {
  const items = await serviceDb()
    .from('media_items')
    .insert(
      NAMES.slice(0, count).map((title, i) => ({
        kind: 'movie' as const,
        title: `${title} ${who.username.slice(-4)}`,
        original_title: i === 0 ? 'മഹേഷിന്റെ പ്രതികാരം' : null,
        original_language: i === 0 ? 'ml' : 'en',
      })),
    )
    .select('id')
  if (items.error) throw items.error
  seeded.push(...items.data.map((i) => i.id))
  const entries = await who.db
    .from('library_entries')
    .insert(
      items.data.map((i) => ({
        user_id: who.id,
        media_item_id: i.id,
        status: 'completed' as const,
        visibility,
      })),
    )
    .select('id, media_item_id')
  if (entries.error) throw entries.error
  return items.data.map((i) => entries.data.find((e) => e.media_item_id === i.id)?.id as string)
}

const save = (who: Person, rows: string[][], faceOut: string[] = []) =>
  who.db.rpc('save_showcase', {
    shelves: rows.map((row, i) => ({
      name: `Shelf ${i + 1}`,
      spines: row.map((entry) => ({
        entry,
        color: '#235a8c',
        height: 80,
        lettering: 'both',
        face_out: faceOut.includes(entry),
      })),
    })),
  })

/** What's stored, as the first letters of the titles on each shelf. */
async function stored(who: Person) {
  const { data } = await who.db.rpc('get_showcase', { target_username: who.username })
  const showcase = data as { shelves: { spines: { title: string }[] }[] } | null
  return showcase?.shelves.map((s) => s.spines.map((b) => b.title[0]).join('')).join('|')
}
const onScreen = (who: Person) =>
  who.page
    .locator('[data-row]')
    .evaluateAll((rows) =>
      rows
        .map((r) =>
          [...r.querySelectorAll('[data-entry] button')]
            .map((b) => b.textContent.trim()[0])
            .join(''),
        )
        .join('|'),
    )
const spine = (who: Person, letter: string) =>
  who.page
    .locator('[data-entry]')
    .filter({ has: who.page.getByRole('button', { name: new RegExp(`^${letter}`) }) })

test('it opens at ten finished titles, filled, and is offered once', async ({ person }) => {
  const who = await person('ada')
  const { page } = who
  await finish(who, 9)
  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(page.getByText('You have enough for a showcase.')).toHaveCount(0)
  await page.goto('/showcase')
  await expect(page.getByText('9 of 10')).toBeVisible()
  expect(await scan(page)).toEqual([])

  const extra = await serviceDb()
    .from('media_items')
    .insert({ kind: 'movie', title: 'Tenth' })
    .select('id')
    .single()
  if (extra.error) throw extra.error
  seeded.push(extra.data.id)
  await who.db.from('library_entries').insert({
    user_id: who.id,
    media_item_id: extra.data.id,
    status: 'completed',
    is_favorite: true,
  })
  await page.goto('/app')
  await expect(page.getByText('You have enough for a showcase.')).toBeVisible()
  await page.getByRole('link', { name: 'Make it' }).click()
  await expect(page.locator('[data-entry]')).toHaveCount(10)
  // The favourite first, poster out. It saves itself.
  await expect.poll(async () => (await stored(who))?.[0]).toBe('T')
  await expect(page.locator('[data-entry]').first()).toHaveAttribute('data-out', 'true')
  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expect(page.getByText('You have enough for a showcase.')).toHaveCount(0)
})

test('the offer can be turned down', async ({ person }) => {
  const who = await person('bea')
  await finish(who, 10)
  await who.page.goto('/app')
  await who.page.getByRole('button', { name: 'Not now' }).click()
  await who.page.reload()
  await expect(who.page.getByRole('heading', { level: 1 })).toBeVisible()
  await who.page.waitForLoadState('networkidle')
  await expect(who.page.getByText('You have enough for a showcase.')).toHaveCount(0)
})

test('spines are dragged along a shelf and between shelves, and undone', async ({ person }) => {
  const who = await person('cal')
  const { page } = who
  const e = await finish(who, 10)
  await save(who, [e.slice(0, 5), e.slice(5)])
  await page.setViewportSize({ width: 1280, height: 1300 })
  await page.goto('/showcase')
  await expect.poll(() => onScreen(who)).toBe('ABCDE|FGHIJ')

  const drag = async (from: string, to: string, side: 'before' | 'after') => {
    const a = await spine(who, from).boundingBox()
    const b = await spine(who, to).boundingBox()
    if (!a || !b) throw new Error('not drawn')
    await page.mouse.move(a.x + a.width / 2, a.y + a.height - 20)
    await page.mouse.down()
    await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height - 20, { steps: 3 })
    await page.mouse.move(b.x + b.width * (side === 'before' ? 0.2 : 0.8), b.y + b.height - 20, {
      steps: 14,
    })
    await page.mouse.up()
  }
  await drag('A', 'C', 'after')
  await expect.poll(() => onScreen(who)).toBe('BCADE|FGHIJ')
  await drag('G', 'D', 'before')
  await expect.poll(() => onScreen(who)).toBe('BCAGDE|FHIJ')
  // A drag isn't a click: nothing was chosen by it.
  await expect(page.getByRole('button', { name: 'Face out' })).toHaveCount(0)
  await expect.poll(() => stored(who)).toBe('BCAGDE|FHIJ')
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await expect.poll(() => stored(who)).toBe('ABCDE|FGHIJ')
  await page.reload()
  await expect.poll(() => onScreen(who)).toBe('ABCDE|FGHIJ')
})

test('a finger holds and then carries; a swipe only scrolls', async ({ person, browserName }) => {
  test.skip(browserName !== 'chromium', 'touch is simulated through Chromium')
  const who = await person('dov')
  const { page } = who
  const e = await finish(who, 11)
  await save(who, [e])
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/showcase')
  await expect.poll(() => onScreen(who)).toBe('ABCDEFGHIJK')
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    })
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  const a = await spine(who, 'B').boundingBox()
  const b = await spine(who, 'E').boundingBox()
  if (!a || !b) throw new Error('not drawn')
  const y = a.y + a.height - 24

  // A swipe leaves everything where it was.
  await touch('touchStart', b.x + 20, y)
  for (let i = 1; i <= 8; i++) await touch('touchMove', b.x + 20 - i * 14, y)
  await touch('touchEnd')
  await page.waitForTimeout(400)
  expect(await onScreen(who)).toBe('ABCDEFGHIJK')
  await page.locator('[data-row]').evaluate((el) => el.scrollTo({ left: 0 }))
  await page.waitForTimeout(400)

  await touch('touchStart', a.x + 20, y)
  await page.waitForTimeout(450)
  for (let i = 1; i <= 10; i++) await touch('touchMove', a.x + 20 + ((b.x + 18 - a.x) * i) / 10, y)
  await page.waitForTimeout(150)
  await touch('touchEnd')
  await expect.poll(() => onScreen(who)).toBe('ACDEBFGHIJK')
  await expect.poll(() => stored(who)).toBe('ACDEBFGHIJK')
})

test('everything works from the keyboard', async ({ person }) => {
  const who = await person('eve')
  const { page } = who
  const e = await finish(who, 10)
  await save(who, [e.slice(0, 5), e.slice(5)])
  await page.goto('/showcase')
  const button = (letter: string) =>
    page.locator('button.case-spine').filter({ hasText: new RegExp(`^${letter}`) })
  await button('A').focus()
  await page.keyboard.press('ArrowRight')
  await expect(button('B')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(button('G')).toBeFocused()
  await page.keyboard.press('Shift+ArrowRight')
  await expect.poll(() => onScreen(who)).toBe('ABCDE|FHGIJ')
  await expect(button('G')).toBeFocused()
  await page.keyboard.press('Shift+ArrowUp')
  await expect.poll(() => onScreen(who)).toBe('ABCDEG|FHIJ')
  await expect(page.locator('p[aria-live=polite]')).toContainText('6 of 6 on Shelf 1')
  await expect.poll(() => stored(who)).toBe('ABCDEG|FHIJ')
})

test('spines, shelves and order can be changed, and it is all kept', async ({ person }) => {
  const who = await person('fay')
  const { page } = who
  const e = await finish(who, 10)
  await save(who, [e.slice(0, 9)])
  await page.setViewportSize({ width: 1280, height: 1300 })
  await page.goto('/showcase')
  await spine(who, 'A').locator('button').click()
  await expect(page.getByText('Alpha', { exact: false }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Wine' }).click()
  await page.getByRole('button', { name: 'Taller' }).click()
  await page.getByRole('combobox', { name: 'Lettering' }).selectOption('original')
  await page.getByRole('button', { name: 'Face out' }).click()
  await expect(spine(who, 'A')).toHaveAttribute('data-out', 'true')
  await page.getByRole('button', { name: 'Close' }).click()

  await page.getByRole('button', { name: 'Add a shelf' }).click()
  await page.getByLabel('Name of shelf 2').fill('Never again (so good)')
  await page.getByRole('button', { name: 'Add titles to Never again' }).click()
  const dialog = page.getByRole('dialog')
  // Only what isn't on a shelf yet.
  await expect(dialog.locator('[aria-pressed]')).toHaveCount(1)
  await dialog.getByRole('button', { name: /^Juliet/ }).click()
  await dialog.getByRole('button', { name: 'Add 1' }).click()
  await expect.poll(() => onScreen(who)).toBe('ABCDEFGHI|J')
  await spine(who, 'B').locator('button').click()
  await page.getByRole('combobox', { name: 'Shelf', exact: true }).selectOption('1')
  await expect.poll(() => onScreen(who)).toBe('ACDEFGHI|JB')
  await page.getByRole('combobox', { name: 'Arrange' }).selectOption('title')
  await expect.poll(() => onScreen(who)).toBe('ACDEFGHI|BJ')
  await page.getByRole('button', { name: 'Remove from the showcase' }).click()
  await expect.poll(() => stored(who)).toBe('ACDEFGHI|J')

  const { data } = await who.db.rpc('get_showcase', { target_username: who.username })
  const shelves = (data as { shelves: { name: string; spines: object[] }[] }).shelves
  expect(shelves[1]?.name).toBe('Never again (so good)')
  expect(shelves[0]?.spines[0]).toMatchObject({
    color: '#7a1f2b',
    height: 86,
    lettering: 'original',
    face_out: true,
  })
  await page.getByRole('button', { name: 'Remove the shelf Never again' }).click()
  await expect.poll(() => stored(who)).toBe('ACDEFGHI')
})

test('a save that fails says so, and can be tried again', async ({ person }) => {
  const who = await person('gus')
  const e = await finish(who, 10)
  await save(who, [e])
  await who.page.goto('/showcase')
  await who.page.route('**/rpc/save_showcase', (route) => route.abort())
  await who.page.getByRole('combobox', { name: 'Arrange' }).selectOption('colour')
  await spine(who, 'A').locator('button').click()
  await who.page.getByRole('button', { name: 'Move right' }).click()
  await expect(who.page.getByText('Not saved.')).toBeVisible()
  await who.page.unroute('**/rpc/save_showcase')
  await who.page.getByRole('button', { name: 'Try again' }).click()
  await expect.poll(() => stored(who)).toBe('BACDEFGHIJ')
})

test('the public link is off until turned on, and shows Public titles only', async ({
  person,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000)
  const who = await person('hal')
  const { page } = who
  const e = await finish(who, 10, 'private')
  await who.db
    .from('library_entries')
    .update({ visibility: 'public' })
    .in('id', [e[0], e[2]] as string[])
  await who.db
    .from('library_entries')
    .update({ review: 'my secret note', rating: 3 })
    .eq('id', e[0] as string)
  await save(who, [e.slice(0, 5), e.slice(5)], [e[2] as string])

  const guest = await browser.newContext({ baseURL, reducedMotion: 'reduce' })
  const visitor = await guest.newPage()
  const answers: string[] = []
  visitor.on('response', async (r) => {
    if (/\/(rest|functions|auth)\/v1\//.test(r.url())) answers.push(await r.text().catch(() => ''))
  })
  await visitor.goto(`/s/${who.username}`)
  await expect(visitor.getByText('Nothing to see here')).toBeVisible()
  expect(await scan(visitor)).toEqual([])

  await page.goto('/showcase')
  await page.getByRole('button', { name: 'Share' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('8 of 10 won’t show', { exact: false })).toBeVisible()
  await dialog.getByLabel('Public link').click()
  await expect(dialog.getByLabel('Link to your showcase')).toHaveValue(
    new RegExp(`/s/${who.username}$`),
  )
  await page.waitForTimeout(300)
  expect(await scan(page)).toEqual([])

  await visitor.reload()
  await expect(
    visitor.getByRole('heading', { level: 1, name: 'Hal Tester’s showcase' }),
  ).toBeVisible()
  await expect(visitor.getByRole('listitem')).toHaveCount(2)
  await expect(visitor.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex')
  expect(await scan(visitor)).toEqual([])
  const html = await visitor.content()
  for (const hidden of ['Bravo', 'Delta', 'Juliet', 'secret note', who.id])
    expect(html + answers.join(''), hidden).not.toContain(hidden)
  expect(answers.join('')).not.toMatch(/rating|review|email|visibility|@e2e\.test/)
  // Pulled out and pushed back; signed out there's nowhere further to go.
  await visitor.getByRole('button', { name: /^Alpha/ }).click()
  await expect(visitor.getByRole('link', { name: /^Open/ })).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Make these 8 Public' }).click()
  await expect(dialog.getByText('All 10 titles show.')).toBeVisible()
  await visitor.reload()
  await expect(visitor.getByRole('listitem')).toHaveCount(10)

  await dialog.getByLabel('Public link').click()
  await expect(dialog.getByLabel('Link to your showcase')).toHaveCount(0)
  await expect
    .poll(async () => {
      await visitor.reload()
      await visitor.waitForLoadState('networkidle')
      return visitor.getByText('Nothing to see here').isVisible()
    })
    .toBe(true)
  await guest.close()
})

test('it is a section of the profile, as each person may see it', async ({ person }) => {
  const owner = await person('ivo')
  const friend = await person('jan')
  const e = await finish(owner, 10, 'private')
  await owner.db.from('profiles').update({ profile_visibility: 'public' }).eq('id', owner.id)
  await owner.db
    .from('library_entries')
    .update({ visibility: 'public' })
    .eq('id', e[0] as string)
  await owner.db
    .from('library_entries')
    .update({ visibility: 'followers' })
    .eq('id', e[1] as string)
  await save(owner, [e])

  const items = (who: Person) =>
    who.page.getByRole('region', { name: 'Showcase' }).getByRole('listitem')
  await friend.page.goto(`/profile/${owner.username}`)
  await expect(items(friend)).toHaveCount(1)
  await friend.page.getByRole('region', { name: 'Showcase' }).getByRole('button').first().click()
  await expect(
    friend.page
      .getByRole('region', { name: 'Showcase' })
      .getByRole('link', { name: /^Open Alpha/ }),
  ).toBeVisible()
  await friend.db.from('follows').insert({ follower_id: friend.id, followed_id: owner.id })
  await friend.page.reload()
  await expect(items(friend)).toHaveCount(2)
  expect(await friend.page.content()).not.toContain('Charlie')

  await owner.page.goto(`/profile/${owner.username}`)
  await expect(items(owner)).toHaveCount(10)
  await owner.page.goto(`/profile/${owner.username}?as=follower`)
  await expect(items(owner)).toHaveCount(2)
  await owner.page.goto(`/profile/${owner.username}?as=visitor`)
  await expect(items(owner)).toHaveCount(1)
})

for (const [width, height] of [
  [360, 740],
  [1280, 900],
] as const)
  test(`the editor fits ${width} pixels and passes the accessibility scan`, async ({ person }) => {
    const who = await person('kay')
    const e = await finish(who, 11)
    await save(who, [e.slice(0, 8), e.slice(8)], [e[1] as string])
    const { page } = who
    await page.setViewportSize({ width, height })
    await page.goto('/showcase')
    await spine(who, 'A').locator('button').click()
    await page.waitForTimeout(700)
    const found = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      cut: [...document.querySelectorAll<HTMLElement>('.case-item:not([data-out])')]
        .filter((item) => {
          const text = item.querySelector('.case-lettering')?.getBoundingClientRect()
          const box = item.getBoundingClientRect()
          return !text || text.bottom > box.bottom + 0.5 || text.width > box.width
        })
        .map((item) => item.textContent),
    }))
    expect(found).toEqual({ overflow: 0, cut: [] })
    for (const theme of ['dark', 'light']) {
      await page.evaluate(
        (t) => document.documentElement.classList.toggle('dark', t === 'dark'),
        theme,
      )
      await page.waitForTimeout(400)
      expect(await scan(page), theme).toEqual([])
    }
    await page.screenshot({ path: `test-results/showcase-${width}.png`, fullPage: true })
  })
