/** "How far have you watched?" when a series is added or edited, on real catalogue titles. */
import { expect, removeTitles, scan, seedTitle, serviceDb, test, type Person } from './fixtures.ts'

const seeded: string[] = []
test.afterEach(async () => {
  const ids = seeded.splice(0)
  if (ids.length === 0) return
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await removeTitles(ids)
})

const dialogOf = (who: Person) => who.page.getByRole('dialog')
const pick = (who: Person, name: string) =>
  dialogOf(who).getByRole('radio', { name, exact: true }).click()

async function save(who: Person) {
  await dialogOf(who).locator('button[type=submit]').click()
  await expect(dialogOf(who)).toBeHidden({ timeout: 30_000 })
}

async function marked(who: Person) {
  const { data } = await who.db
    .from('episode_progress')
    .select('season_number, episode_number')
    .order('season_number')
    .order('episode_number')
  return (data ?? []).map((e) => `${e.season_number}:${e.episode_number}`)
}

test('adding a finished anime marks every episode', { tag: '@catalog' }, async ({ person }) => {
  const who = await person('pam')
  const { page } = who
  await page.goto('/title/tenrai-anime-52991')
  await page.getByRole('button', { name: 'Add to library' }).click({ timeout: 30_000 })
  // The watchlist asks nothing; anything else asks how far.
  await expect(dialogOf(who).getByText('How far have you watched?')).toHaveCount(0)
  await pick(who, 'Completed')
  await expect(dialogOf(who).getByRole('radio', { name: 'All of it' })).toBeChecked()
  for (const gone of ['Started', 'Finished', 'Current season', 'Current episode'])
    await expect(dialogOf(who).getByLabel(gone)).toHaveCount(0)
  await save(who)

  await expect(page.getByText('28 / 28 watched')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Episode 28 watched' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText(/Started \d|Finished \d|Watched \d/)).toHaveCount(0)
  expect(await marked(who)).toHaveLength(28)

  await page.goto('/library')
  await expect(page.getByText('Completed 1 anime · 28 episodes watched')).toBeVisible()
  await expect(page.getByText('28 of 28 episodes')).toBeVisible()
  await page.goto('/stats')
  await expect(page.getByText('28', { exact: true }).first()).toBeVisible()
})

test(
  '“up to” on a show with seasons marks the earlier ones too, and can be changed',
  { tag: '@catalog' },
  async ({ person }) => {
    const who = await person('quin')
    const { page } = who
    await page.goto('/title/tmdb-tv-95396') // Severance
    await page.getByRole('button', { name: 'Add to library' }).click({ timeout: 30_000 })
    await pick(who, 'Watching')
    // An empty or impossible answer says so, next to the question, and saves nothing.
    await dialogOf(who).locator('button[type=submit]').click()
    await expect(dialogOf(who).getByText('Which episode did you last watch?')).toBeVisible()
    await dialogOf(who).getByLabel('Season', { exact: true }).selectOption('2')
    // The season's own episodes to choose from, and choosing another season starts again.
    const episode = dialogOf(who).getByLabel('Last episode watched')
    await expect(episode.locator('option:enabled')).toHaveCount(10, { timeout: 30_000 })
    await expect(episode.locator('option:enabled').first()).toHaveText(/^1\. ./)
    await episode.selectOption('10')
    await dialogOf(who).getByLabel('Season', { exact: true }).selectOption('1')
    await expect(episode.locator('option:enabled')).toHaveCount(9, { timeout: 30_000 })
    await expect(episode).toHaveValue('')
    await dialogOf(who).locator('button[type=submit]').click()
    await expect(dialogOf(who).getByText('Which episode did you last watch?')).toBeVisible()
    expect((await who.db.from('library_entries').select('id')).data).toEqual([])

    await dialogOf(who).getByLabel('Season', { exact: true }).selectOption('2')
    await episode.selectOption('3')
    await save(who)
    expect(await marked(who)).toEqual([
      ...Array.from({ length: 9 }, (_, i) => `1:${i + 1}`),
      '2:1',
      '2:2',
      '2:3',
    ])
    const position = await who.db
      .from('library_entries')
      .select('current_season_number, current_episode_number')
      .single()
    expect(position.data).toEqual({ current_season_number: 2, current_episode_number: 3 })

    // The home page carries on from there.
    await page.goto('/app')
    await page.getByRole('button', { name: /^Log next episode of Severance/ }).click()
    await expect.poll(async () => (await marked(who)).at(-1), { timeout: 30_000 }).toBe('2:4')

    // Editing something else leaves the episodes alone...
    await page.goto('/title/tmdb-tv-95396')
    await page.getByRole('button', { name: 'Edit entry' }).click({ timeout: 30_000 })
    await expect(dialogOf(who).getByRole('radio', { name: 'Leave as is' })).toBeChecked()
    await pick(who, '9 out of 10')
    await save(who)
    expect(await marked(who)).toHaveLength(13)

    // ...and going back unmarks what was only marked, never what was logged.
    await page.getByRole('button', { name: 'Edit entry' }).click()
    await pick(who, 'Up to…')
    await dialogOf(who).getByLabel('Season', { exact: true }).selectOption('1')
    await dialogOf(who).getByLabel('Last episode watched').selectOption('2')
    await save(who)
    expect(await marked(who)).toEqual(['1:1', '1:2', '2:4'])
  },
)

test('a title already marked Completed with nothing ticked is fixed by opening and saving it', async ({
  person,
}) => {
  const who = await person('rae')
  const { page } = who
  const id = await seedTitle({ title: 'Hand Added Show', kind: 'series', known_episode_count: 6 })
  seeded.push(id)
  await who.db
    .from('library_entries')
    .insert({ user_id: who.id, media_item_id: id, status: 'completed' })
  await page.goto(`/title/${id}`)
  await page.getByRole('button', { name: 'Edit entry' }).click()
  await expect(dialogOf(who).getByText('0 of 6 marked')).toBeVisible()
  await expect(dialogOf(who).getByRole('radio', { name: 'All of it' })).toBeChecked()
  await save(who)
  await expect(page.getByText('Watched up to episode 6 of 6')).toBeVisible()
  expect(await marked(who)).toHaveLength(6)
})

test('a hand-added show lists its episodes, or asks for the number without a total', async ({
  person,
}) => {
  const who = await person('uma')
  const { page } = who
  for (const total of [6, null]) {
    const id = await seedTitle({ title: 'By Hand', kind: 'series', known_episode_count: total })
    seeded.push(id)
    await page.goto(`/title/${id}`)
    await page.getByRole('button', { name: 'Add to library' }).click()
    await pick(who, 'Watching')
    const episode = dialogOf(who).getByLabel('Last episode watched')
    if (total) {
      await expect(episode.locator('option:enabled')).toHaveCount(6)
      await episode.selectOption('4')
    } else await episode.fill('4')
    await save(who)
    await expect.poll(() => marked(who)).toHaveLength(total ? 4 : 8)
  }
})

test(
  'a very long show is marked whole, skipping what has not aired',
  { tag: '@catalog' },
  async ({ person }) => {
    test.setTimeout(120_000)
    const who = await person('sid')
    const { page } = who
    await page.goto('/title/tenrai-anime-21') // One Piece, still airing
    await page.getByRole('button', { name: 'Add to library' }).click({ timeout: 30_000 })
    await pick(who, 'Completed')
    await dialogOf(who).locator('button[type=submit]').click()
    await expect(dialogOf(who)).toBeHidden({ timeout: 90_000 })
    const { count } = await who.db
      .from('episode_progress')
      .select('id', { count: 'exact', head: true })
    // Past the API's 1000-row response limit, so the page must read it in parts too.
    expect(count).toBeGreaterThan(1000)
    await expect(page.getByText(new RegExp(`${count} (/ [0-9]+ )?watched`))).toBeVisible()
  },
)

test(
  'the question passes the accessibility scan, dark and light, on a phone',
  { tag: '@catalog' },
  async ({ person }) => {
    const who = await person('tess')
    const { page } = who
    await page.setViewportSize({ width: 360, height: 780 })
    await page.goto('/title/tmdb-tv-95396')
    await page.getByRole('button', { name: 'Add to library' }).click({ timeout: 30_000 })
    await pick(who, 'Watching')
    await dialogOf(who).locator('button[type=submit]').click()
    await expect(dialogOf(who).getByRole('alert')).toBeVisible()
    // Long episode names must not push the list past the edge of a phone.
    const list = dialogOf(who).getByLabel('Last episode watched')
    await expect(list).toBeEnabled({ timeout: 30_000 })
    await list.selectOption('9')
    const [box, dialog] = [await list.boundingBox(), await dialogOf(who).boundingBox()]
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThan((dialog?.x ?? 0) + (dialog?.width ?? 0))
    await page.screenshot({ path: 'test-results/so-far-phone.png' })
    for (const theme of ['dark', 'light']) {
      await page.evaluate(
        (t) => document.documentElement.classList.toggle('dark', t === 'dark'),
        theme,
      )
      await page.waitForTimeout(400)
      expect(await scan(page), theme).toEqual([])
    }
  },
)
