/** Editing an entry: nothing typed or saved elsewhere is lost without a word. */
import { expect, removeTitles, seedTitle, serviceDb, test, type Person } from './fixtures.ts'
import { daysAway, seedShow, standInCatalogue } from './standin.ts'

const seeded: string[] = []
test.afterEach(async () => {
  const ids = seeded.splice(0)
  if (ids.length === 0) return
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await removeTitles(ids)
})

async function inLibrary(
  who: Person,
  mediaItemId: string,
  status: 'watching' | 'completed' = 'completed',
) {
  const { data, error } = await who.db
    .from('library_entries')
    .insert({ user_id: who.id, media_item_id: mediaItemId, status })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

async function film(who: Person) {
  const id = await seedTitle({ title: 'Much Discussed' })
  seeded.push(id)
  return { id, entry: await inLibrary(who, id) }
}

const entryOf = async (who: Person, id: string) =>
  (await who.db.from('library_entries').select('status, rating, review').eq('id', id).single()).data

test('saving in a second tab keeps what the first one changed', async ({ person }) => {
  const who = await person('ada')
  const { id, entry } = await film(who)
  const second = await who.page.context().newPage()
  for (const page of [who.page, second]) {
    await page.goto(`/title/${id}`)
    await page.getByRole('button', { name: 'Edit entry' }).click()
  }
  const first = who.page.getByRole('dialog')
  await first.getByRole('radio', { name: 'Dropped' }).click()
  await first.getByRole('radio', { name: '3 out of 10' }).click()
  await first.getByRole('button', { name: 'Save' }).click()
  await expect(first).toBeHidden()

  await second.getByRole('dialog').getByLabel('Notes or review').fill('Only a note')
  await second.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(second.getByRole('dialog')).toBeHidden()
  expect(await entryOf(who, entry)).toEqual({
    status: 'dropped',
    rating: 3,
    review: 'Only a note',
  })
})

test('closing with unsaved notes asks first', async ({ person }) => {
  const who = await person('bea')
  const { id, entry } = await film(who)
  const { page } = who
  await page.goto('/library')
  await page
    .getByRole('link', { name: /Much Discussed/ })
    .first()
    .click()
  await expect(page).toHaveURL(new RegExp(id))
  const edit = page.getByRole('button', { name: 'Edit entry' })
  const dialog = page.getByRole('dialog', { name: 'Edit entry' })
  const question = page.getByRole('dialog', { name: 'Discard your notes?' })
  const notes = dialog.getByLabel('Notes or review')

  // Nothing typed, nothing asked.
  await edit.click()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  await edit.click()
  await notes.fill('A long thought')
  for (const leave of [
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(5, 5),
    () => page.goBack(),
  ]) {
    await leave()
    await expect(question).toBeVisible()
    await question.getByRole('button', { name: 'Cancel' }).click()
    await expect(question).toBeHidden()
    await expect(notes).toHaveValue('A long thought')
  }
  await expect(page).toHaveURL(new RegExp(id))

  await page.goBack()
  await question.getByRole('button', { name: 'Discard' }).click()
  await expect(page).toHaveURL(/\/library$/)
  expect((await entryOf(who, entry))?.review).toBeNull()

  // Saving asks nothing.
  await page.goto(`/title/${id}`)
  await edit.click()
  await notes.fill('A long thought')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(question).toHaveCount(0)
  expect((await entryOf(who, entry))?.review).toBe('A long thought')
})

test('swiping the sheet away on a phone keeps unsaved notes too', async ({ person }) => {
  const who = await person('cal')
  const { id } = await film(who)
  const { page } = who
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(`/title/${id}`)
  await page.getByRole('button', { name: 'Edit entry' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit entry' })
  const notes = dialog.getByLabel('Notes or review')
  await notes.fill('Typed on a phone')
  await page.waitForTimeout(600)
  const before = await dialog.boundingBox()
  const x = 187
  const y = (before?.y ?? 0) + 12
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 150, { steps: 5 })
  await page.mouse.move(x, 805, { steps: 5 })
  await page.mouse.up()
  const question = page.getByRole('dialog', { name: 'Discard your notes?' })
  await expect(question).toBeVisible()
  await question.getByRole('button', { name: 'Cancel' }).click()
  await expect(notes).toHaveValue('Typed on a phone')
  // Back where it was, not left off the bottom of the screen.
  await expect
    .poll(async () => Math.abs(((await dialog.boundingBox())?.y ?? 9999) - (before?.y ?? 0)))
    .toBeLessThan(5)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
})

test('a note over the limit is kept and pointed out, not cut', async ({ person }) => {
  const who = await person('dov')
  const { id, entry } = await film(who)
  const { page } = who
  await page.goto(`/title/${id}`)
  await page.getByRole('button', { name: 'Edit entry' }).click()
  const dialog = page.getByRole('dialog')
  const notes = dialog.getByLabel('Notes or review')
  const long = 'word '.repeat(1100) + 'the end'
  await notes.focus()
  await page.keyboard.insertText(long)
  await expect(notes).toHaveValue(long)
  await expect(dialog.getByText('5,507 / 5,000')).toBeVisible()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText(/507 over the limit/)).toBeVisible()
  await expect(notes).toBeFocused()
  expect((await entryOf(who, entry))?.review).toBeNull()
})

test('“Not started” says when episodes ticked by hand stay', async ({ person }) => {
  const who = await person('eli')
  const made = await seedShow({ title: 'Half Remembered', airDates: [-9, -8, -7].map(daysAway) })
  seeded.push(made.mediaItemId)
  await standInCatalogue(who.page, { shows: [made] })
  await inLibrary(who, made.mediaItemId, 'watching')
  const { page } = who
  await page.goto(`/title/${made.key}`)
  const answer = async (name: string) => {
    await page.getByRole('button', { name: 'Edit entry' }).click()
    await page.getByRole('dialog').getByRole('radio', { name, exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
  }
  // Marks made here do go, with nothing more to say.
  await answer('All of it')
  await expect(page.getByText('3 / 3 watched')).toBeVisible()
  await answer('Not started')
  await expect(page.getByText('0 / 3 watched')).toBeVisible()
  await expect(page.getByText(/stays? watched/)).toHaveCount(0)

  await page.getByRole('button', { name: 'Episode 1 watched' }).click()
  await expect(page.getByText('1 / 3 watched')).toBeVisible()
  await answer('Not started')
  await expect(page.getByText('1 episode you ticked yourself stays watched')).toBeVisible()
  await expect(page.getByText('1 / 3 watched')).toBeVisible()
})

test('an entry and its episodes are saved together or not at all', async ({ person }) => {
  const who = await person('fay')
  const id = await seedTitle({ title: 'By Hand', kind: 'series' })
  seeded.push(id)
  const entry = await inLibrary(who, id, 'watching')
  const { page } = who
  await page.goto(`/title/${id}`)
  await page.getByRole('button', { name: 'Edit entry' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Completed' }).click()
  await dialog.getByRole('radio', { name: 'Up to…' }).click()
  await dialog.getByLabel('Last episode watched').fill('12')
  await dialog.getByLabel('Notes or review').fill('Half saved')
  await dialog.getByRole('radio', { name: 'Public' }).click()
  // More episodes than the database takes at once: it refuses after changing the entry.
  const save = '**/rest/v1/rpc/save_entry'
  const many = Array.from({ length: 5001 }, (_, i) => i + 1)
  await page.route(save, (route) =>
    route.request().method() === 'POST'
      ? route.continue({
          postData: JSON.stringify({
            ...(route.request().postDataJSON() as object),
            seasons: many.map(() => 1),
            episodes: many,
          }),
        })
      : route.fallback(),
  )
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Couldn’t save')).toBeVisible()
  await expect(page.getByText('too many episodes at once')).toBeVisible()
  await page.unroute(save)
  const stored = async () =>
    (
      await who.db
        .from('library_entries')
        .select('status, visibility, review, current_episode_number')
        .eq('id', entry)
        .single()
    ).data
  expect(await stored()).toEqual({
    status: 'watching',
    visibility: 'private',
    review: null,
    current_episode_number: null,
  })

  // What was typed is still there, and saves when tried again.
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  expect(await stored()).toEqual({
    status: 'completed',
    visibility: 'public',
    review: 'Half saved',
    current_episode_number: 12,
  })
})
