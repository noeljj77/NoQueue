/**
 * delete-account: removes the caller's images, hand-added titles and sign-in.
 * Everything else they own goes with the sign-in, by cascade.
 * Body: { confirm: <their username> }. Signed-in users only.
 */
import { admin, HttpError, serve } from '../_shared/server.ts'

const BUCKET = 'profile-media'

serve({ name: 'delete', perMinute: 5, perDay: 20 }, async (_req, body, userId) => {
  const db = admin()
  const profile = await db.from('profiles').select('username').eq('id', userId).single()
  if (profile.error) throw profile.error
  const confirm =
    body && typeof body === 'object' && 'confirm' in body ? String(body.confirm).trim() : ''
  if (confirm.toLowerCase() !== profile.data.username)
    throw new HttpError(400, 'invalid_request', 'Type your username to confirm')

  // Images first: once the sign-in is gone nothing says whose they were.
  for (;;) {
    const files = await db.storage.from(BUCKET).list(userId, { limit: 100 })
    if (files.error) throw files.error
    if (files.data.length === 0) break
    const removed = await db.storage
      .from(BUCKET)
      .remove(files.data.map((file) => `${userId}/${file.name}`))
    if (removed.error) throw removed.error
    if (removed.data.length === 0) throw new Error('images could not be removed')
  }
  const purged = await db.rpc('purge_manual_titles', { target: userId })
  if (purged.error) throw purged.error
  const deleted = await db.auth.admin.deleteUser(userId)
  if (deleted.error) throw deleted.error
  return { deleted: true }
})
