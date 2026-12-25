/** The app's main promises, through the screen. Numbers group tests by promise. */
import { expect, removeTitles, scan, seedTitle, serviceDb, test, type Person } from './fixtures.ts'

const seeded: string[] = []
async function title(fields: Parameters<typeof seedTitle>[0]) {
  const id = await seedTitle(fields)
  seeded.push(id)
  return id
}
test.afterEach(async () => {
  // Runs before the people are deleted, so clear what points at the titles first.
  const ids = seeded.splice(0)
  if (ids.length === 0) return
  await serviceDb().from('collection_items').delete().in('media_item_id', ids)
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await removeTitles(ids)
})

async function track(
  who: Person,
  mediaItemId: string,
  fields: Record<string, unknown> = {},
): Promise<string> {
  const { data, error } = await who.db
    .from('library_entries')
    .insert({ user_id: who.id, media_item_id: mediaItemId, ...fields })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

test.describe('signed out', () => {
  test('1. landing offers a way in, app pages are closed, nothing is sample data', async ({
    page,
  }) => {
    await page.goto('/library')
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('button', { name: 'Try it first' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
    expect(await scan(page)).toEqual([])
  })

  test('the typefaces load by themselves, without the Japanese list', async ({ page }) => {
    await page.route('**/fonts-japanese*', (route) => route.abort())
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const loaded = await page.evaluate(async () => {
      const faces = ['400 1em "Dela Gothic One"']
      for (const weight of [400, 500, 700]) faces.push(`${weight} 1em "Zen Kaku Gothic New"`)
      const found = await Promise.all(
        faces.map((face) => document.fonts.load(face, 'Film').catch(() => [])),
      )
      // A missing weight is quietly replaced by a near one, so check which came.
      return found.map((list) => list.map((face) => face.weight).join())
    })
    expect(loaded).toEqual(['400', '400', '500', '700'])
  })

  test('16. TMDB is credited', async ({ page }) => {
    await page.goto('/about')
    await expect(page.getByText(/uses the TMDB API but is not endorsed or certified/)).toBeVisible()
    // Their rules: the approved logo, undistorted, less prominent than our own mark.
    const logo = page.getByRole('img', { name: 'TMDB', exact: true })
    await expect(logo).toBeVisible()
    const drawn = await logo.evaluate((el) => {
      const img = el as HTMLImageElement
      return { loaded: img.naturalWidth > 0, width: img.clientWidth, height: img.clientHeight }
    })
    expect(drawn.loaded).toBe(true)
    expect(drawn.width / drawn.height).toBeCloseTo(273.42 / 35.52, 0)
    const ours = await page.getByRole('link', { name: 'NoQueue home' }).boundingBox()
    expect(drawn.width).toBeLessThan(ours?.width ?? 0)
    expect(drawn.height).toBeLessThan(ours?.height ?? 0)
  })

  test('15. unknown addresses explain themselves', async ({ page }) => {
    await page.goto('/nope')
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  })
})

test('4, 5. a hand-added title goes into the library and changes status', async ({ person }) => {
  const { page, db } = await person('ana')
  await page.goto('/app')
  await page.getByRole('button', { name: 'Add manually' }).click()
  const dialog = page.getByRole('dialog')
  const name = `Home Movie ${Date.now()}`
  await dialog.getByLabel('Title', { exact: true }).fill(name)
  await dialog.locator('button[type=submit]').click()
  await expect(dialog).toBeHidden()

  await page.goto('/library')
  await page.getByRole('link', { name: new RegExp(name) }).click()
  await page.getByRole('button', { name: 'Edit entry' }).click()
  await page.getByRole('radio', { name: 'Completed' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Save/ }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  const { data } = await db.from('library_entries').select('status, visibility, media_item_id')
  expect(data?.[0]).toMatchObject({ status: 'completed', visibility: 'private' })
  seeded.push(data?.[0]?.media_item_id as string)
})

test('6. ratings can be switched off without losing them', async ({ person }) => {
  const { page, db, ...rest } = await person('ben')
  const id = await title({ title: 'Rated Film' })
  await track({ page, db, ...rest }, id, { status: 'completed' })
  await page.goto(`/title/${id}`)
  await page.getByRole('button', { name: 'Edit entry' }).click()
  await page.getByRole('radio', { name: '8 out of 10' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Save/ }).click()
  await expect(page.getByText('8/10')).toBeVisible()

  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Use ratings' }).click()
  await expect
    .poll(
      async () =>
        (await db.from('user_preferences').select('ratings_enabled').single()).data
          ?.ratings_enabled,
    )
    .toBe(false)
  await page.goto(`/title/${id}`)
  await page.getByRole('button', { name: 'Edit entry' }).click()
  await expect(page.getByRole('radio', { name: '8 out of 10' })).toHaveCount(0)
  await page.getByLabel('Notes or review (optional)').fill('Edited while ratings were off')
  await page.getByRole('dialog').getByRole('button', { name: /^Save/ }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  const { data } = await db.from('library_entries').select('rating, review').single()
  expect(data).toEqual({ rating: 8, review: 'Edited while ratings were off' })
})

test('a completed film counts as watched, with no dates to fill in', async ({ person }) => {
  const who = await person('cat')
  const { page } = who
  const id = await title({ title: 'Seen Once', runtime_minutes: 120 })
  await track(who, id)
  await page.goto('/stats')
  await expect(page.getByText('0 minutes')).toBeVisible()

  await page.goto(`/title/${id}`)
  await page.getByRole('button', { name: 'Edit entry' }).click()
  await page.getByRole('radio', { name: 'Completed' }).click()
  await expect(page.getByRole('dialog').locator('input[type^=date]')).toHaveCount(0)
  await page.getByRole('dialog').getByRole('button', { name: /^Save/ }).click()
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.goto('/stats')
  await expect(page.getByText('2 hours')).toBeVisible()
  await page.goto('/library')
  await expect(page.getByText('Completed 1 film', { exact: true })).toBeVisible()
})

test('no screen says when anything was watched, and the diary is gone', async ({ person }) => {
  test.setTimeout(120_000)
  const who = await person('dot')
  const { page } = who
  await who.db
    .from('profiles')
    .update({ profile_visibility: 'public', show_stats: true, show_activity: true })
    .eq('id', who.id)
  const id = await title({ title: 'Dated Film' })
  const entry = await track(who, id, {
    status: 'completed',
    visibility: 'public',
    started_at: '2026-01-05',
    completed_at: '2026-02-06',
  })
  // As stored by the old diary.
  await who.db.from('watch_events').insert({
    user_id: who.id,
    library_entry_id: entry,
    event_type: 'movie_watch',
    watched_at: '2026-02-06T21:00:00Z',
  })
  await page.goto('/history')
  await expect(page).toHaveURL('/library')
  for (const path of [
    '/app',
    '/library',
    '/stats',
    '/collections',
    `/profile/${who.username}`,
    `/title/${id}`,
    '/settings',
    '/settings/profile',
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    const text = await page.locator('body').innerText()
    expect(text, path).not.toMatch(
      /diary|\b(5 Jan|6 Feb|Jan 2026|Feb 2026)\b|\d{1,2}:\d{2}|recent activity|watch activity/i,
    )
    await expect(page.locator('input[type^=date], time'), path).toHaveCount(0)
  }
  // Nor does the API hand a friend any of it.
  const friend = await person('eli')
  const { data } = await friend.db.rpc('get_shared_entries', { target: who.id })
  expect(data).toHaveLength(1)
  expect(JSON.stringify(data)).not.toMatch(/\d{4}-\d{2}-\d{2}|_at"/)
  expect((await friend.db.from('watch_events').select('id')).data).toEqual([])
})

test(
  '3, 8. search finds anime; episodes count once however often they are watched',
  { tag: '@catalog' },
  async ({ person }) => {
    const { page, db } = await person('dev')
    await page.goto('/search?q=frieren&kind=anime')
    const hit = page.getByRole('link', { name: /Frieren/ }).first()
    await expect(hit).toBeVisible({ timeout: 25_000 })
    await hit.click()
    await page.getByRole('button', { name: 'Add to library' }).click()
    await page.getByRole('dialog').locator('button[type=submit]').click()
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 20_000 })

    const first = page.getByRole('button', { name: 'Episode 1 watched' })
    await expect(first).toBeVisible({ timeout: 25_000 })
    await first.click()
    await expect(first).toHaveAttribute('aria-pressed', 'true')
    // On the watchlist until the suggestion is accepted: the status never changes by itself.
    expect((await db.from('library_entries').select('status').single()).data?.status).toBe(
      'planned',
    )
    await page.getByRole('button', { name: 'Mark Watching' }).click()
    await expect(page.getByText('Marked Watching')).toBeVisible()
    await page.getByRole('button', { name: 'More for episode 1', exact: true }).click()
    await page.getByRole('menuitem', { name: /rewatch/i }).click()
    await expect.poll(async () => (await db.from('watch_events').select('id')).data?.length).toBe(2)
    const { data } = await db.from('episode_progress').select('episode_number, times_watched')
    expect(data).toEqual([{ episode_number: 1, times_watched: 2 }])

    await page.goto('/app')
    await page.getByRole('button', { name: /^Mark .*watched$/ }).click()
    await expect
      .poll(async () => (await db.from('episode_progress').select('id')).data?.length, {
        timeout: 25_000,
      })
      .toBe(2)

    // A tap too many is taken back from the same message, and only that one.
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByText(/^Took back Frieren.* S1 E2$/)).toBeVisible()
    const after = await db.from('episode_progress').select('episode_number, times_watched')
    expect(after.data).toEqual([{ episode_number: 1, times_watched: 2 }])
    const entry = await db.from('library_entries').select('current_episode_number').single()
    expect(entry.data).toEqual({ current_episode_number: 1 })
  },
)

test('3. search finds films in their original script', { tag: '@catalog' }, async ({ person }) => {
  const { page } = await person('eva')
  await page.goto(`/search?q=${encodeURIComponent('പ്രേമം')}`)
  await expect(page.getByRole('link', { name: /Premam/ }).first()).toBeVisible({ timeout: 25_000 })
})

test(
  '3. search reads Turkish letters typed plainly or as they are',
  { tag: '@catalog' },
  async ({ person }) => {
    const { page } = await person('eva')
    for (const typed of ['kis uykusu', 'Kış Uykusu']) {
      await page.goto(`/search?q=${encodeURIComponent(typed)}`)
      await expect(page.getByRole('link', { name: /Winter Sleep/ }).first()).toBeVisible({
        timeout: 25_000,
      })
    }
    await page.goto('/search?q=kivanc')
    await expect(page.getByText('Kıvanç Tatlıtuğ').first()).toBeVisible({ timeout: 25_000 })
  },
)

test(
  '3. home suggests what to watch next from what was liked',
  { tag: '@catalog' },
  async ({ person }) => {
    const { page } = await person('eva')
    await page.goto('/search?q=the%20dark%20knight&kind=movie')
    await page
      .getByRole('button', { name: /^Seen it ?: The Dark Knight$/ })
      .first()
      .click({ timeout: 25_000 })
    await expect(page.getByText('The Dark Knight · Seen')).toBeVisible({ timeout: 20_000 })

    await page.goto('/app')
    const row = page.getByRole('region', { name: 'What to watch next' })
    await expect(row.getByText('Because you liked The Dark Knight').first()).toBeVisible({
      timeout: 25_000,
    })
    await row.getByRole('link', { name: 'See all' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'What to watch next' })).toBeVisible()
    const first = page.getByRole('listitem').filter({ hasText: 'Because you liked' }).first()
    const title = (await first.getByRole('heading', { level: 3 }).textContent()) ?? ''
    await first.getByRole('button', { name: `Add to watchlist: ${title}` }).click()
    // Added titles leave the list at once.
    await expect(page.getByRole('heading', { level: 3, name: title, exact: true })).toHaveCount(0)
  },
)

test('9. the library filters by status, type, language and favourites', async ({ person }) => {
  const who = await person('fin')
  const { page } = who
  await track(who, await title({ title: 'Malayalam Film', original_language: 'ml' }), {
    status: 'completed',
    is_favorite: true,
  })
  await track(
    who,
    await title({
      title: 'Anime Show',
      kind: 'series',
      category: 'anime',
      original_language: 'ja',
    }),
    { status: 'watching' },
  )
  const film = page.getByRole('heading', { name: 'Malayalam Film' })
  const show = page.getByRole('heading', { name: 'Anime Show' })
  for (const [query, filmShown] of [
    ['status=completed', true],
    ['status=watching', false],
    ['kind=movie', true],
    ['kind=anime', false],
    ['lang=ml', true],
    ['lang=ja', false],
    ['fav=1', true],
    ['q=anime', false],
  ] as const) {
    await page.goto(`/library?${query}`)
    await expect(filmShown ? film : show, query).toBeVisible()
    await expect(filmShown ? show : film, query).toHaveCount(0)
  }
})

test('2, 10, 12. private titles stay private everywhere a friend can look', async ({ person }) => {
  const owner = await person('gil')
  const friend = await person('hana')
  const secret = await title({ title: 'Secret Film', is_manual: true, created_by: owner.id })
  const shared = await title({ title: 'Shared Film' })
  const secretEntry = await track(owner, secret, {
    status: 'completed',
    is_favorite: true,
    rating: 1,
    review: 'hidden words',
  })
  const sharedEntry = await track(owner, shared, {
    status: 'completed',
    is_favorite: true,
    visibility: 'public',
    rating: 2,
    review: 'hidden words',
  })
  await owner.db.from('profiles').update({ profile_visibility: 'public' }).eq('id', owner.id)
  await owner.db.rpc('set_profile_favorites', { entry_ids: [secretEntry, sharedEntry] })
  await owner.db.from('watch_events').insert(
    [secretEntry, sharedEntry].map((library_entry_id) => ({
      user_id: owner.id,
      library_entry_id,
      event_type: 'movie_watch' as const,
      note: 'hidden words',
    })),
  )

  // Make the collection on screen, both titles in it, the secret one as its cover.
  const { page } = owner
  await page.goto('/collections')
  await page.getByRole('button', { name: 'New collection' }).first().click()
  await page.getByLabel('Name', { exact: true }).fill('Our shelf')
  await page.getByRole('radio', { name: 'Public' }).click()
  await page.getByRole('button', { name: 'Create' }).click()
  await page.waitForURL(/\/collections\/[0-9a-f-]{36}$/)
  const collectionUrl = page.url()
  await page.getByRole('button', { name: 'Add titles' }).first().click()
  for (const name of ['Secret Film', 'Shared Film']) {
    await page
      .getByRole('dialog')
      .getByRole('button', { name: new RegExp(name) })
      .click()
    await expect(page.getByText(`Added “${name}”`)).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Cover').selectOption({ label: 'Secret Film' })
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('1 title is hidden from others')).toBeVisible()

  // Every response the friend's browser receives, not just what it draws.
  const bodies: string[] = []
  friend.page.on('response', async (r) => {
    if (r.url().includes('54321')) bodies.push(await r.text().catch(() => ''))
  })
  await friend.page.goto(`/profile/${owner.username}`)
  await expect(friend.page.getByRole('heading', { name: 'Shared Film' }).first()).toBeVisible()
  await expect(friend.page.getByText('Secret Film')).toHaveCount(0)
  await friend.page.goto(collectionUrl)
  await expect(friend.page.getByRole('heading', { name: 'Shared Film' })).toBeVisible()
  await expect(friend.page.getByText('Secret Film')).toHaveCount(0)
  await friend.page.goto(`/title/${secret}`)
  await expect(friend.page.getByText('Secret Film')).toHaveCount(0)
  const everything = bodies.join('\n')
  expect(everything).toContain('Shared Film')
  for (const leak of ['Secret Film', secret, secretEntry, 'hidden words'])
    expect(everything.includes(leak), leak).toBe(false)

  // And asking the API directly.
  const tables = ['library_entries', 'watch_events', 'episode_progress'] as const
  for (const table of tables)
    expect((await friend.db.from(table).select('*')).data, table).toEqual([])
  expect((await friend.db.from('media_items').select('id').eq('id', secret)).data).toEqual([])
  // Nor can a friend write as the owner.
  const write = await friend.db
    .from('library_entries')
    .insert({ user_id: owner.id, media_item_id: shared })
  expect(write.error?.code).toBe('42501')
})

test('11, 13. a private profile is customised, requested, accepted, and left', async ({
  person,
}) => {
  const owner = await person('ivo')
  const friend = await person('joy')
  await track(owner, await title({ title: 'For Followers' }), {
    status: 'completed',
    visibility: 'followers',
  })

  await owner.page.goto('/settings/profile')
  await owner.page.getByRole('textbox', { name: 'Bio' }).fill('Hello from a test')
  await owner.page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(owner.page.getByText('Profile saved')).toBeVisible()
  await owner.page.getByRole('button', { name: 'Add a title' }).click()
  await owner.page
    .getByRole('dialog')
    .getByRole('button', { name: /For Followers/ })
    .click()
  await expect(
    owner.page.getByRole('button', { name: 'Remove For Followers from Top 10' }),
  ).toBeVisible()

  await friend.page.goto('/friends')
  await friend.page.getByLabel('Search people by username').fill(owner.username.slice(0, 6))
  await friend.page.getByRole('button', { name: 'Request to follow' }).click()
  await friend.page.goto(`/profile/${owner.username}`)
  await expect(friend.page.getByRole('heading', { name: 'This profile is private' })).toBeVisible()
  await expect(friend.page.getByText('Hello from a test')).toHaveCount(0)

  await owner.page.goto('/friends')
  await owner.page.getByRole('button', { name: 'Accept' }).click()
  await expect(owner.page.getByText('now follows you')).toBeVisible()

  await friend.page.reload()
  await expect(friend.page.getByText('Hello from a test')).toBeVisible()
  await expect(friend.page.getByRole('heading', { name: 'Top 1' })).toBeVisible()

  await owner.page.getByRole('tab', { name: 'Followers' }).click()
  await owner.page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(owner.page.getByText('no longer follows you')).toBeVisible()
  await friend.page.reload()
  await expect(friend.page.getByRole('heading', { name: 'This profile is private' })).toBeVisible()
})

test('13. blocking hides both people from each other', async ({ person }) => {
  const owner = await person('kai')
  const other = await person('lea')
  await owner.db.from('profiles').update({ profile_visibility: 'public' }).eq('id', owner.id)
  await other.db.from('profiles').update({ profile_visibility: 'public' }).eq('id', other.id)
  await owner.page.goto(`/profile/${other.username}`)
  await owner.page.getByRole('button', { name: `More for @${other.username}` }).click()
  await owner.page.getByRole('menuitem', { name: 'Block' }).click()
  await owner.page.getByRole('dialog').getByRole('button', { name: 'Block' }).click()
  await expect(
    owner.page.getByRole('heading', { name: `You blocked @${other.username}` }),
  ).toBeVisible()
  await other.page.goto(`/profile/${owner.username}`)
  await expect(other.page.getByRole('heading', { name: 'Profile not found' })).toBeVisible()
  const follow = await other.db
    .from('follows')
    .insert({ follower_id: other.id, followed_id: owner.id })
  expect(follow.error?.code).toBe('42501')
})

test('15. every page fits a phone and passes the accessibility scan, dark and light', async ({
  person,
  browserName,
}) => {
  test.setTimeout(180_000)
  const who = await person('mia')
  let { page } = who
  const id = await title({
    title: 'An Unusually Long Film Title That Keeps Going: The Return of the Long Title',
    original_title: 'ഒരു നീണ്ട സിനിമയുടെ പേര്',
    original_language: 'ml',
  })
  const entry = await track(who, id, { status: 'watching', visibility: 'public', rating: 7 })
  await who.db.from('watch_events').insert({
    user_id: who.id,
    library_entry_id: entry,
    event_type: 'movie_watch',
  })
  const { data: collection } = await who.db
    .from('custom_collections')
    .insert({ user_id: who.id, name: 'Shelf' })
    .select('id')
    .single()
  await who.db
    .from('collection_items')
    .insert({ collection_id: collection?.id as string, media_item_id: id })

  const errors: string[] = []
  const prepare = async () => {
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width: 360, height: 780 })
  }
  await prepare()
  const problems: Record<string, unknown> = {}
  const check = async (path: string) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    if (overflow > 0) problems[`${path} overflow`] = overflow
    for (const theme of ['dark', 'light']) {
      await page.evaluate(
        (t) => document.documentElement.classList.toggle('dark', t === 'dark'),
        theme,
      )
      await page.waitForTimeout(400)
      const found = await scan(page).catch(async (error: unknown) => {
        // The scan sometimes crashes Firefox itself, which ordinary visits never do. The
        // other browsers scan the same page, so here it's noted and the rest goes on.
        if (browserName !== 'firefox' || !/Page crashed/.test(String(error))) throw error
        console.warn(`Not scanned, Firefox crashed: ${path} ${theme}`)
        test.info().annotations.push({ type: 'not scanned', description: `${path} ${theme}` })
        page = await page.context().newPage()
        await prepare()
        return null
      })
      if (!found) return
      if (found.length) problems[`${path} ${theme}`] = found
    }
  }
  for (const path of [
    '/app',
    '/search',
    '/library',
    '/stats',
    '/collections',
    `/collections/${collection?.id}`,
    '/friends',
    `/profile/${who.username}`,
    '/settings',
    '/settings/profile',
    '/showcase',
    `/title/${id}`,
    '/about',
    '/privacy',
  ]) {
    await check(path)
  }
  expect(problems).toEqual({})
  expect(errors).toEqual([])
})

test('15. dialogs and menus pass the accessibility scan too', async ({ person }) => {
  const who = await person('noa')
  const { page } = who
  const id = await title({ title: 'Dialog Film' })
  await track(who, id, { status: 'watching' })
  const problems: Record<string, unknown> = {}
  const check = async (name: string) => {
    await page.waitForTimeout(400)
    const found = await scan(page)
    if (found.length) problems[name] = found
  }
  for (const theme of ['dark', 'light']) {
    await page.goto(`/title/${id}`)
    const set = () =>
      page.evaluate((t) => document.documentElement.classList.toggle('dark', t === 'dark'), theme)
    for (const button of [/^Edit entry/, /^Add to collection/]) {
      await page.getByRole('button', { name: button }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await set()
      await check(`${button} ${theme}`)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
    }
    await page.goto('/app')
    await page.getByRole('button', { name: 'Add manually' }).click()
    await set()
    await check(`Add manually ${theme}`)
    await page.keyboard.press('Escape')
    await page.goto('/collections')
    await page.getByRole('button', { name: 'New collection' }).click()
    await set()
    await check(`New collection ${theme}`)
  }
  expect(problems).toEqual({})
})

test('15. on a phone, dialogs are sheets that pass the scan and close with a swipe down', async ({
  person,
}) => {
  const who = await person('pia')
  const { page } = who
  await page.setViewportSize({ width: 375, height: 812 })
  const id = await title({ title: 'Sheet Film' })
  await track(who, id, { status: 'watching' })
  const sheet = page.locator('[data-slot=sheet-content]')
  const problems: Record<string, unknown> = {}
  for (const theme of ['dark', 'light']) {
    await page.goto(`/title/${id}`)
    await page.evaluate(
      (t) => document.documentElement.classList.toggle('dark', t === 'dark'),
      theme,
    )
    for (const button of [/^Edit entry/, /^Add to collection/]) {
      await page.getByRole('button', { name: button }).click()
      await expect(sheet).toBeVisible()
      await page.waitForTimeout(400)
      const found = await scan(page)
      if (found.length) problems[`${button} ${theme}`] = found
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
    }
  }
  expect(problems).toEqual({})

  // Pulled up by its header it grows to full height; pulled hard down, it closes.
  await page.getByRole('button', { name: /^Edit entry/ }).click()
  await expect(sheet).toHaveAttribute('data-height', 'half')
  const heading = page.getByRole('dialog').getByRole('heading', { name: 'Edit entry' })
  const pull = async (dy: number) => {
    // Once the sheet is still: measured as it slides in, the heading is below the screen.
    await page.waitForTimeout(700)
    const box = await heading.boundingBox()
    if (!box) throw new Error('The sheet has no heading on screen')
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(x, y + (dy * i) / 10)
      await page.waitForTimeout(16)
    }
    await page.mouse.up()
  }
  await pull(-150)
  await expect(sheet).toHaveAttribute('data-height', 'full')
  await pull(500)
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('1. signing out returns to the landing page and closes the app', async ({ person }) => {
  const { page } = await person('oli')
  await page.goto('/settings')
  await page.getByRole('main').getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/')
  await page.goto('/app')
  await expect(page).toHaveURL('/')
})
