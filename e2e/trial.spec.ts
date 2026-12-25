/** Trying it without an account, the page on how it's built, and changing many titles at once. */
import type { Browser, Page } from '@playwright/test'
import { expect, removeTitles, scan, seedTitle, serviceDb, test } from './fixtures.ts'

async function visitor(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({ baseURL, reducedMotion: 'reduce' })
  return { context, page: await context.newPage() }
}

const signedInAs = (page: Page) =>
  page.evaluate(() => {
    const raw = localStorage.getItem('sb-127-auth-token')
    return raw ? (JSON.parse(raw) as { user: { id: string } }).user.id : null
  })

async function remove(id: string | null) {
  if (!id) return
  const { error } = await serviceDb().auth.admin.deleteUser(id)
  if (error && error.status !== 404) throw error
}

test('a trial starts without Google, keeps to itself and ends cleanly', async ({
  browser,
  baseURL,
}) => {
  const { context, page } = await visitor(browser, baseURL)
  let id: string | null = null
  try {
    await page.goto('/')
    await page.getByRole('button', { name: 'Try it first' }).click()
    await expect(page).toHaveURL(/\/app$/)
    id = await signedInAs(page)
    expect(id).not.toBeNull()

    // No name to choose: straight into the app, told plainly what this is.
    const bar = page.getByRole('note', { name: 'Trial' })
    await expect(bar).toContainText('Nobody else can see it')
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/choose|username/i)
    const { data: profile } = await serviceDb()
      .from('profiles')
      .select('display_name, is_set_up')
      .eq('id', id as string)
      .single()
    expect(profile).toEqual({ display_name: 'Guest', is_set_up: false })
    expect(await scan(page)).toEqual([])

    await page.goto('/friends')
    await expect(page.getByText('A trial keeps to itself')).toBeVisible()
    await expect(page.getByLabel('Search people by username')).toHaveCount(0)

    await page.goto('/settings')
    await expect(page.getByRole('button', { name: 'Delete account' })).toHaveCount(0)
    await page.goto('/settings/profile')
    await expect(page.getByLabel('Username')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Upload photo' })).toBeHidden()

    // Ending it asks first, from anywhere, then deletes it there and then.
    const question = page.getByRole('dialog', { name: 'End the trial?' })
    await bar.getByRole('button', { name: 'End now' }).click()
    await expect(question).toBeVisible()
    await question.getByRole('button', { name: 'Cancel' }).click()
    await expect(question).toBeHidden()
    expect((await serviceDb().auth.admin.getUserById(id as string)).data.user).not.toBeNull()
    await page.goto('/settings')
    await page.locator('#main').getByRole('button', { name: 'End trial' }).click()
    await question.getByRole('button', { name: 'End trial' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('button', { name: 'Try it first' })).toBeVisible()
    const { data } = await serviceDb().auth.admin.getUserById(id as string)
    expect(data.user).toBeNull()
  } finally {
    await context.close()
    await remove(id)
  }
})

test('a trial starts with a sample library', { tag: '@catalog' }, async ({ browser, baseURL }) => {
  const { context, page } = await visitor(browser, baseURL)
  let id: string | null = null
  try {
    await page.goto('/')
    await page.getByRole('button', { name: 'Try it first' }).click()
    await expect(page).toHaveURL(/\/app$/)
    id = await signedInAs(page)
    await expect(page.getByText('A sample library to try')).toBeVisible({ timeout: 90_000 })
    await page.goto('/library')
    await expect(page.getByRole('tab', { name: /^All 10/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /^Watching 1/ })).toBeVisible()
    // Reloading doesn't add them again.
    await page.reload()
    await expect(page.getByRole('tab', { name: /^All 10/ })).toBeVisible()
  } finally {
    await context.close()
    await remove(id)
  }
})

test('How it’s built is open to anyone and fits a phone', async ({ browser, baseURL }) => {
  const { context, page } = await visitor(browser, baseURL)
  try {
    await page.goto('/')
    await page.getByRole('link', { name: 'How it’s built' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'How it’s built' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try it first' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Noel John Jacob' })).toHaveAttribute(
      'href',
      'https://github.com/noeljj77',
    )
    expect(await scan(page)).toEqual([])
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `${width}px`).toBe(0)
    }
  } finally {
    await context.close()
  }
})

test('many titles change who sees them at once, and back', async ({ person }) => {
  const me = await person('vic')
  const ids: string[] = []
  try {
    for (const title of ['Bulk Alpha', 'Bulk Beta', 'Bulk Gamma', 'Other Delta']) {
      const media = await seedTitle({ title })
      ids.push(media)
      const { error } = await me.db.from('library_entries').insert({
        user_id: me.id,
        media_item_id: media,
        status: 'completed',
        visibility: 'private',
      })
      if (error) throw error
    }
    const seen = async () => {
      const { data } = await me.db
        .from('library_entries')
        .select('visibility, media_items ( title )')
        .eq('user_id', me.id)
      return Object.fromEntries(
        (data ?? []).map((e) => [(e.media_items as { title: string }).title, e.visibility]),
      )
    }

    const { page } = me
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/library')
    await page.getByRole('button', { name: 'Select' }).click()
    const bar = page.getByRole('region', { name: 'Selected titles' })
    await expect(bar.getByRole('button', { name: 'Public' })).toBeDisabled()
    await page.locator('label', { hasText: 'Bulk Alpha' }).click()
    await page.locator('label', { hasText: 'Other Delta' }).click()
    await expect(page.getByRole('checkbox', { name: /Bulk Alpha/ })).toBeChecked()
    await expect(bar).toContainText('2 selected')

    // On a phone the bar sits above the tab bar, every button in reach.
    const nav = await page.getByRole('navigation', { name: 'Primary' }).last().boundingBox()
    const box = await bar.boundingBox()
    expect(box && nav && box.y + box.height <= nav.y).toBe(true)
    expect(await scan(page)).toEqual([])

    await bar.getByRole('button', { name: 'Public' }).click()
    await expect(page.getByText('2 titles are now Public')).toBeVisible()
    expect(await seen()).toEqual({
      'Bulk Alpha': 'public',
      'Bulk Beta': 'private',
      'Bulk Gamma': 'private',
      'Other Delta': 'public',
    })
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect.poll(seen).toMatchObject({ 'Bulk Alpha': 'private', 'Other Delta': 'private' })

    // "Select all" means what the search shows, nothing more.
    await page.getByRole('searchbox', { name: 'Search your library' }).fill('Bulk')
    await page.getByRole('button', { name: 'Select' }).click()
    await bar.getByRole('button', { name: 'Select all 3' }).click()
    await expect(bar).toContainText('3 selected')
    await bar.getByRole('button', { name: 'Followers' }).click()
    await expect(page.getByText('3 titles are now Followers')).toBeVisible()
    expect(await seen()).toEqual({
      'Bulk Alpha': 'followers',
      'Bulk Beta': 'followers',
      'Bulk Gamma': 'followers',
      'Other Delta': 'private',
    })
    // Done: back to ordinary posters that open their pages.
    await expect(bar).toBeHidden()
    await expect(page.getByRole('checkbox')).toHaveCount(0)
  } finally {
    await serviceDb().from('library_entries').delete().in('media_item_id', ids)
    await removeTitles(ids)
  }
})
