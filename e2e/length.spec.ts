/** Hours watched depend on knowing how long an episode is. */
import { expect, serviceDb, test } from './fixtures.ts'

test(
  'a show TMDB gives no length for still counts towards time watched',
  { tag: '@catalog' },
  async ({ person }) => {
    const { page, db } = await person('vic')
    await page.goto('/title/tmdb-tv-95396') // Severance: episode_run_time is empty
    await expect(page.getByText('50 min per episode')).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Add to library' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('radio', { name: 'Completed' }).click()
    await dialog.locator('button[type=submit]').click()
    await expect(dialog).toBeHidden({ timeout: 30_000 })

    const { data } = await db.from('library_entries').select('media_item_id').single()
    const item = () =>
      serviceDb()
        .from('media_items')
        .select('runtime_minutes')
        .eq('id', data?.media_item_id as string)
        .single()
    expect((await item()).data?.runtime_minutes).toBe(50)
    await page.goto('/stats')
    await expect(page.getByText('16 hours')).toBeVisible() // 19 × 50 min

    // One saved before the fix: nothing counted, until the show is next opened.
    await serviceDb()
      .from('media_items')
      .update({ runtime_minutes: null })
      .eq('id', data?.media_item_id as string)
    await page.goto('/stats')
    await expect(page.getByText('0 minutes')).toBeVisible()
    await page.goto('/title/tmdb-tv-95396')
    await expect.poll(async () => (await item()).data?.runtime_minutes).toBe(50)
    await page.goto('/stats')
    await expect(page.getByText('16 hours')).toBeVisible()

    // A known length is never overwritten.
    await serviceDb()
      .from('media_items')
      .update({ runtime_minutes: 47 })
      .eq('id', data?.media_item_id as string)
    await page.goto('/title/tmdb-tv-95396')
    await expect(page.getByText('50 min per episode')).toBeVisible()
    expect((await item()).data?.runtime_minutes).toBe(47)
    await serviceDb()
      .from('media_items')
      .update({ runtime_minutes: 50 })
      .eq('id', data?.media_item_id as string)
  },
)
