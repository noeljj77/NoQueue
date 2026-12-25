/** Keeping count of episodes, and the lists that depend on it, against a stand-in catalogue. */
import { expect, removeTitles, seedTitle, serviceDb, test, type Person } from './fixtures.ts'
import { daysAway, find, seedShow, standInCatalogue, type StandInShow } from './standin.ts'

const seeded: string[] = []
test.afterEach(async () => {
  const ids = seeded.splice(0)
  if (ids.length === 0) return
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await removeTitles(ids)
})

async function show(fields: Parameters<typeof seedShow>[0]) {
  const made = await seedShow(fields)
  seeded.push(made.mediaItemId)
  return made
}

/** In the library as Watching, with episodes 1 to `upTo` watched. */
async function watching(who: Person, mediaItemId: string, upTo: number) {
  const { data, error } = await who.db
    .from('library_entries')
    .insert({ user_id: who.id, media_item_id: mediaItemId, status: 'watching' })
    .select('id')
    .single()
  if (error) throw error
  const marked = await who.db.rpc('set_watched_so_far', {
    target_entry: data.id,
    seasons: Array.from({ length: upTo }, () => 1),
    episodes: Array.from({ length: upTo }, (_, i) => i + 1),
  })
  if (marked.error) throw marked.error
  return data.id
}

const past = (n: number) => Array.from({ length: n }, (_, i) => daysAway(-400 + i))

const openSeason = async (who: Person, { key }: StandInShow) => {
  await who.page.goto(`/title/${key}`)
  const more = who.page.getByRole('button', { name: 'More for episode 1', exact: true })
  await expect(more).toBeVisible()
}

test('more than a thousand watched episodes are all counted', async ({ person }) => {
  const who = await person('max')
  const id = await seedTitle({ title: 'Endless', kind: 'series', known_episode_count: 1300 })
  seeded.push(id)
  await watching(who, id, 1200)
  await who.page.goto('/library')
  await expect(who.page.getByText('1200 of 1300 episodes').first()).toBeVisible()
})

test('unmarking the latest episode goes back to the one before', async ({ person }) => {
  const who = await person('una')
  const made = await show({ title: 'Backwards', airDates: past(6) })
  await standInCatalogue(who.page, { shows: [made] })
  const entry = await watching(who, made.mediaItemId, 4)
  const position = async () =>
    (
      await who.db
        .from('library_entries')
        .select('current_season_number, current_episode_number')
        .eq('id', entry)
        .single()
    ).data

  await openSeason(who, made)
  const tick = (n: number) => who.page.getByRole('button', { name: `Episode ${n} watched` })
  // One in the middle leaves the place alone.
  await tick(2).click()
  await expect(tick(2)).toHaveAttribute('aria-pressed', 'false')
  expect(await position()).toEqual({ current_season_number: 1, current_episode_number: 4 })
  await tick(4).click()
  await expect(tick(4)).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(position).toEqual({ current_season_number: 1, current_episode_number: 3 })
  await who.page.goto('/app')
  await expect(who.page.getByRole('button', { name: 'Mark episode 4 watched' })).toBeVisible()

  // With nothing left, the show starts over.
  await openSeason(who, made)
  await who.page.getByRole('button', { name: 'Unmark season' }).click()
  await who.page
    .getByRole('alertdialog')
    .or(who.page.getByRole('dialog'))
    .getByRole('button', { name: 'Unmark season' })
    .click()
  await expect.poll(position).toEqual({ current_season_number: null, current_episode_number: null })
})

test('episodes ticked quickly on a slow connection are all saved', async ({ person }) => {
  const who = await person('ivy')
  const made = await show({ title: 'In a Hurry', airDates: past(8) })
  await standInCatalogue(who.page, { shows: [made] })
  const entry = await watching(who, made.mediaItemId, 0)
  await openSeason(who, made)
  await who.page.route('**/rest/v1/**', async (route) => {
    await new Promise((r) => setTimeout(r, 300))
    await route.fallback()
  })
  // Forced: a person doesn't wait for the last one to finish.
  const tick = async (n: number, watched: boolean) => {
    const button = who.page.getByRole('button', { name: `Episode ${n} watched` })
    await button.click({ force: true })
    await expect(button).toHaveAttribute('aria-pressed', String(watched), { timeout: 250 })
  }
  const saved = async () => {
    const { data } = await who.db
      .from('library_entries')
      .select('current_episode_number, episode_progress ( episode_number, times_watched )')
      .eq('id', entry)
      .single()
    return {
      position: data?.current_episode_number,
      watched: data?.episode_progress.map((e) => e.episode_number).sort(),
      most: Math.max(0, ...(data?.episode_progress.map((e) => e.times_watched) ?? [])),
    }
  }
  for (const n of [3, 1, 5, 2, 4]) await tick(n, true)
  await expect.poll(saved).toEqual({ position: 5, watched: [1, 2, 3, 4, 5], most: 1 })

  // And back, once those have settled.
  for (const n of [4, 5])
    await expect(who.page.getByRole('button', { name: `Episode ${n} watched` })).toBeEnabled()
  for (const n of [5, 4]) await tick(n, false)
  await expect.poll(saved).toEqual({ position: 3, watched: [1, 2, 3], most: 1 })
  await expect(who.page.getByText('3 / 8 watched')).toBeVisible()
})

test('marking a season leaves out what hasn’t aired', async ({ person }) => {
  const who = await person('ira')
  const made = await show({
    title: 'Still Airing',
    airDates: [...past(3), daysAway(7), daysAway(14)],
  })
  await standInCatalogue(who.page, { shows: [made] })
  const entry = await watching(who, made.mediaItemId, 1)
  await openSeason(who, made)

  await who.page.getByRole('button', { name: 'More for episode 5' }).click()
  await expect(who.page.getByRole('menuitem', { name: 'Mark watched' })).toBeVisible()
  await expect(who.page.getByRole('menuitem', { name: 'Mark all up to here' })).toHaveCount(0)
  await who.page.keyboard.press('Escape')

  await who.page.getByRole('button', { name: 'Mark remaining 2 watched' }).click()
  await expect(who.page.getByText('2 episodes marked watched')).toBeVisible()
  await expect(who.page.getByRole('button', { name: /^Mark (remaining|season)/ })).toHaveCount(0)
  const { data } = await who.db
    .from('episode_progress')
    .select('episode_number')
    .eq('library_entry_id', entry)
    .order('episode_number')
  expect(data?.map((e) => e.episode_number)).toEqual([1, 2, 3])
})

test('a show that gained episodes carries on from Home', async ({ person }) => {
  const who = await person('gil')
  // Saved when it had four.
  const made = await show({ title: 'Renewed', airDates: past(8), saved: 4 })
  await standInCatalogue(who.page, { shows: [made] })
  const entry = await watching(who, made.mediaItemId, 4)
  await who.page.goto('/app')
  await who.page.getByRole('button', { name: 'Mark episode 5 watched' }).click()
  await expect(who.page.getByText('Logged Renewed S1 E5')).toBeVisible()
  await who.page.getByRole('button', { name: 'Undo' }).click()
  await expect(who.page.getByText('Took back Renewed S1 E5')).toBeVisible()
  const { data } = await who.db
    .from('library_entries')
    .select('current_episode_number')
    .eq('id', entry)
    .single()
  expect(data?.current_episode_number).toBe(4)
})

test('a changed entry shows on the profile straight away', async ({ person }) => {
  const who = await person('pia')
  await standInCatalogue(who.page)
  const id = await seedTitle({ title: 'Now Public' })
  seeded.push(id)
  await who.db.from('library_entries').insert({
    user_id: who.id,
    media_item_id: id,
    status: 'completed',
    visibility: 'public',
  })
  const { page } = who
  await page.goto(`/profile/${who.username}`)
  await expect(page.getByRole('link', { name: /Now Public/ }).first()).toBeVisible()
  // Within the app from here on: a reload would hide what's out of date.
  await page
    .getByRole('link', { name: /Now Public/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Edit entry' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Remove/ })
    .click()
  await page
    .getByRole('dialog')
    .or(page.getByRole('alertdialog'))
    .last()
    .getByRole('button', { name: /^Remove/ })
    .click()
  await expect(page.getByRole('button', { name: 'Add to library' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(who.username))
  await expect(page.getByRole('link', { name: /Now Public/ })).toHaveCount(0)
})

test('choosing Search again clears the last search', async ({ person }) => {
  const { page } = await person('sol')
  await standInCatalogue(page)
  await page.goto('/search?q=heat')
  const box = page.getByRole('main').getByRole('searchbox')
  await expect(box).toHaveValue('heat')
  await page.getByRole('link', { name: 'Search', exact: true }).first().click()
  await expect(box).toHaveValue('')
  // Longer than the pause before typing reaches the address.
  await page.waitForTimeout(600)
  await expect(page).toHaveURL(/\/search$/)
  await box.fill('ran')
  await expect(page).toHaveURL(/q=ran/)
  await expect(box).toHaveValue('ran')
})

for (const { path, name } of [
  { path: '/app', name: 'Home' },
  { path: '/next', name: 'its own page' },
])
  test(`Show others swaps the suggestions on ${name}, and says when it can’t`, async ({
    person,
  }) => {
    const who = await person('oda')
    const id = await seedTitle({ title: 'Liked' })
    seeded.push(id)
    await who.db
      .from('library_entries')
      .insert({ user_id: who.id, media_item_id: id, status: 'completed' })
    let broken = true
    await standInCatalogue(who.page, {
      recommended: (mix) =>
        mix ? (broken ? null : [find('Second Pick')]) : [find('First Pick', ['Liked'])],
    })
    const { page } = who
    await page.goto(path)
    await expect(page.getByRole('heading', { name: 'First Pick' })).toBeVisible()
    await page.getByRole('button', { name: 'Show others' }).click()
    await expect(page.getByText('Couldn’t find others')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'First Pick' })).toBeVisible()
    broken = false
    await page.getByRole('button', { name: 'Show others' }).click()
    await expect(page.getByRole('heading', { name: 'Second Pick' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'First Pick' })).toHaveCount(0)
  })
