/** Open to anyone: first visit, usernames, leaving, invitations, limits, reports. */
import { expect, scan, serviceDb, test, type Person } from './fixtures.ts'

const rowOf = async (who: Person) =>
  (await serviceDb().from('profiles').select('*').eq('id', who.id).single()).data

test('a first visit asks how to appear, and takes nothing from Google unless told to', async ({
  newcomer,
  person,
}) => {
  const who = await newcomer('zoe', {
    full_name: 'Zoe Secretname',
    avatar_url: 'https://image.tmdb.org/t/p/w92/wfMgsfDrtouYOM6MbrkHtU96Xij.jpg',
  })
  const other = await person('abe')
  const before = await rowOf(who)
  expect(JSON.stringify(before)).not.toMatch(/zoe|secretname/i)

  const { page } = who
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/library')
  await expect(page.getByRole('heading', { name: 'How should you appear?' })).toBeVisible()
  // Only the first name is offered, and nothing is stored until they continue.
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Zoe')
  for (const theme of ['dark', 'light']) {
    await page.evaluate(
      (t) => document.documentElement.classList.toggle('dark', t === 'dark'),
      theme,
    )
    await page.waitForTimeout(400)
    expect(await scan(page), theme).toEqual([])
  }

  const box = page.getByLabel('Username')
  await box.fill(other.username)
  await expect(page.getByText(`@${other.username} is taken`)).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alert')).toHaveText('That username is taken.')
  await box.fill('No Spaces!')
  await expect(page.getByText('Letters, digits, dots and underscores only.')).toBeVisible()
  await box.fill('noqueue')
  await expect(page.getByText('@noqueue is taken')).toBeVisible()
  const mine = `zoe.${who.id.slice(0, 8)}`
  await box.fill(mine)
  await expect(page.getByText(`@${mine} is free`)).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible()
  expect(await rowOf(who)).toMatchObject({
    username: mine,
    display_name: 'Zoe',
    avatar_url: null,
    is_set_up: true,
  })

  // Changing it again, whenever they like.
  await page.goto('/settings/profile')
  await page.getByLabel('Username').fill(`${mine}.two`)
  await expect(page.getByText(`@${mine}.two is free`)).toBeVisible()
  await page.getByRole('button', { name: 'Save', exact: true }).first().click()
  await expect(page.getByText('Profile saved')).toBeVisible()
  expect((await rowOf(who))?.username).toBe(`${mine}.two`)
})

test('the Google photo is used only when chosen', async ({ newcomer }) => {
  const photo = 'https://image.tmdb.org/t/p/w92/wfMgsfDrtouYOM6MbrkHtU96Xij.jpg'
  const who = await newcomer('yan', { full_name: 'Yan', avatar_url: photo })
  await who.page.goto('/app')
  await who.page.getByLabel('Use my Google photo').click()
  await who.page.getByLabel('Username').fill(`yan.${who.id.slice(0, 8)}`)
  await who.page.getByRole('button', { name: 'Continue' }).click()
  await expect(who.page.getByRole('heading', { name: 'How should you appear?' })).toBeHidden()
  expect((await rowOf(who))?.avatar_url).toBe(photo)
})

test('nobody can find or open someone who has not chosen a name', async ({ newcomer, person }) => {
  const hidden = await newcomer('xia', { full_name: 'Xia' })
  const seeker = await person('wes')
  const username = (await rowOf(hidden))?.username ?? ''
  await seeker.page.goto(`/profile/${username}`)
  await expect(seeker.page.getByText('Profile not found')).toBeVisible()
  await seeker.page.goto('/friends')
  await seeker.page.getByLabel('Search people by username').fill(username)
  await expect(seeker.page.getByText(`@${username}`, { exact: true })).toHaveCount(0)
})

test('an invite link leads to the profile, through signing in', async ({
  person,
  browser,
  browserName,
}) => {
  const host = await person('vera')
  await host.db.from('profiles').update({ profile_visibility: 'public' }).eq('id', host.id)
  // Only Chromium lets a test read the clipboard; elsewhere, note what was written to it.
  if (browserName === 'chromium')
    await host.page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  else
    await host.page.addInitScript(() => {
      const copied = window as unknown as { copied?: string }
      navigator.clipboard.writeText = async (text) => void (copied.copied = text)
      navigator.clipboard.readText = async () => copied.copied ?? ''
    })
  await host.page.goto('/friends')
  await host.page.getByRole('button', { name: 'Invite someone' }).click()
  await expect(host.page.getByRole('button', { name: 'Copied' })).toBeVisible()
  const link = await host.page.evaluate(() => navigator.clipboard.readText())
  expect(link).toMatch(new RegExp(`/profile/${host.username}$`))

  const guest = await person('ula')
  const session = (await guest.page.context().storageState()).origins[0]?.localStorage.find(
    (item) => item.name === 'sb-127-auth-token',
  )
  const visitor = await browser.newContext({ baseURL: new URL(link).origin })
  const page = await visitor.newPage()
  await page.goto(link)
  await expect(page).toHaveURL('/')
  // Google sends them back to this page, signed in, in the same tab.
  await page.evaluate(
    (item) => localStorage.setItem(item.name, item.value),
    session as { name: string; value: string },
  )
  await page.goto('/auth/callback')
  await expect(page).toHaveURL(`/profile/${host.username}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Vera Tester' })).toBeVisible()
  // Used once: the next sign-in starts at Home.
  await page.goto('/')
  await expect(page).toHaveURL('/app')
  await visitor.close()
})

test('a waiting request shows before opening Friends', async ({ person }) => {
  const host = await person('tia')
  const asker = await person('sol')
  await asker.db.from('follows').insert({ follower_id: asker.id, followed_id: host.id })
  await host.page.goto('/app')
  await expect(host.page.getByRole('link', { name: /Friends.*waiting/ })).toBeVisible()
  await host.page.setViewportSize({ width: 375, height: 800 })
  await expect(host.page.getByRole('button', { name: /Account menu.*waiting/ })).toBeVisible()
  expect(await scan(host.page)).toEqual([])
})

test('a profile says what both have seen', async ({ person }) => {
  const a = await person('rob')
  const b = await person('pia')
  await b.db.from('profiles').update({ profile_visibility: 'public' }).eq('id', b.id)
  const titles = ['Shared Seen', 'Only Theirs', 'Theirs Private']
  const ids: string[] = []
  for (const title of titles) {
    const row = await serviceDb()
      .from('media_items')
      .insert({ kind: 'movie', title })
      .select('id')
      .single()
    if (row.error) throw row.error
    ids.push(row.data.id)
  }
  const add = (who: Person, i: number, visibility: 'public' | 'private') =>
    who.db.from('library_entries').insert({
      user_id: who.id,
      media_item_id: ids[i] as string,
      status: 'completed',
      visibility,
    })
  await add(a, 0, 'private')
  await add(a, 2, 'private')
  await add(b, 0, 'public')
  await add(b, 1, 'public')
  await add(b, 2, 'private')
  await a.page.goto(`/profile/${b.username}`)
  const both = a.page.getByRole('button', { name: 'You’ve both seen one of these' })
  await both.click()
  await expect(a.page.getByRole('link', { name: 'Shared Seen', exact: true }).first()).toBeVisible()
  expect(await a.page.content()).not.toContain('Theirs Private')
  await serviceDb().from('library_entries').delete().in('media_item_id', ids)
  await serviceDb().from('media_items').delete().in('id', ids)
})

test('everything can be downloaded, and the account deleted for good', async ({ newcomer }) => {
  test.setTimeout(90_000)
  const who = await newcomer('oto', { full_name: 'Oto' }, true)
  const admin = serviceDb()
  const { page } = who
  // A hand-added title, an entry and an image, to see them go.
  const manual = await admin
    .from('media_items')
    .insert({ kind: 'movie', title: 'Typed By Oto', is_manual: true, created_by: who.id })
    .select('id')
    .single()
  if (manual.error) throw manual.error
  await who.db
    .from('library_entries')
    .insert({ user_id: who.id, media_item_id: manual.data.id, review: 'a private note' })
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  )
  const upload = await who.db.storage
    .from('profile-media')
    .upload(`${who.id}/avatar-1.png`, pixel, { contentType: 'image/png' })
  expect(upload.error).toBeNull()

  await page.goto('/settings')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download', exact: true }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('noqueue.json')
  const path = await file.path()
  const { readFileSync } = await import('node:fs')
  const data = JSON.parse(readFileSync(path, 'utf8'))
  expect(data.library[0]).toMatchObject({
    review: 'a private note',
    title: { title: 'Typed By Oto' },
  })
  expect(Object.keys(data).sort()).toEqual([
    'collections',
    'episodes',
    'following',
    'library',
    'profile',
    'settings',
    'showcase',
    'topTen',
    'viewings',
  ])

  await page.getByRole('button', { name: 'Delete account' }).click()
  const dialog = page.getByRole('dialog')
  const confirm = dialog.getByRole('button', { name: 'Delete account' })
  await expect(confirm).toBeDisabled()
  await dialog.getByLabel(/^Type .* to confirm$/).fill('someone.else')
  await expect(confirm).toBeDisabled()
  await page.waitForTimeout(300)
  expect(await scan(page)).toEqual([])
  await dialog.getByLabel(/^Type .* to confirm$/).fill(who.username)
  await confirm.click()
  await expect(page.getByText('Your account is deleted')).toBeVisible({ timeout: 30_000 })
  await expect(page).toHaveURL('/')

  const gone = async (table: 'profiles' | 'library_entries', column: string) =>
    (
      await admin
        .from(table)
        .select('*')
        .eq(column as 'id', who.id)
    ).data
  expect(await gone('profiles', 'id')).toEqual([])
  expect(await gone('library_entries', 'user_id')).toEqual([])
  expect((await admin.from('media_items').select('id').eq('id', manual.data.id)).data).toEqual([])
  expect((await admin.storage.from('profile-media').list(who.id)).data).toEqual([])
  expect((await admin.auth.admin.getUserById(who.id)).data.user).toBeNull()
})

test('an account is deleted only with its own username', async ({ person }) => {
  const who = await person('nia')
  for (const body of [{}, { confirm: '' }, { confirm: 'someone' }, { confirm: null }]) {
    const { error } = await who.db.functions.invoke('delete-account', { body })
    expect(error, JSON.stringify(body)).not.toBeNull()
  }
  expect(await rowOf(who)).not.toBeNull()
})

test('searching too fast is slowed down, in plain words', async ({ person }) => {
  const who = await person('max')
  const minute = new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString()
  const next = new Date(Date.parse(minute) + 60_000).toISOString()
  const full = await serviceDb()
    .from('usage_counters')
    .insert([
      { user_id: who.id, bucket: 'search:minute', window_start: minute, used: 60 },
      { user_id: who.id, bucket: 'search:minute', window_start: next, used: 60 },
    ])
  expect(full.error).toBeNull()
  await who.page.goto('/search?q=premam')
  await expect(who.page.getByText('That’s a lot in a short time.', { exact: false })).toBeVisible({
    timeout: 30_000,
  })
})

test('only someone who runs the site sees the inbox', async ({ person }) => {
  const who = await person('lev')
  const reported = await person('kim')
  await who.db.from('user_reports').insert({
    reporter_id: who.id,
    reported_user_id: reported.id,
    content_type: 'profile',
    reason: 'Pretending to be someone else',
  })
  await who.page.goto('/settings')
  await expect(who.page.getByRole('link', { name: 'Open' })).toHaveCount(0)
  await who.page.goto('/inbox')
  await expect(who.page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  expect((await who.db.rpc('get_admin_inbox')).error?.code).toBe('42501')
})

test('the privacy page is open to everyone and reads well', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/')
  await page.getByRole('link', { name: 'Privacy & terms' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy & terms' })).toBeVisible()
  expect(await scan(page)).toEqual([])
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0)
})
