import { requireSupabase } from '@/lib/supabase'

const BUCKET = 'profile-media'
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024

/** Plain-words problem with a chosen file, or null when it can be uploaded. */
export function imageProblem(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'Use a JPEG, PNG or WebP image.'
  if (file.size > MAX_IMAGE_BYTES) return 'That image is over 3 MB. Try a smaller one.'
  return null
}

/** Uploads into the user's own folder (the only place storage policies allow) and returns its URL. */
export async function uploadProfileImage(userId: string, kind: 'avatar' | 'banner', file: File) {
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${userId}/${kind}-${Date.now()}.${ext}`
  const storage = requireSupabase().storage.from(BUCKET)
  const { error } = await storage.upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return storage.getPublicUrl(path).data.publicUrl
}

/** Best-effort removal of a previous upload; other URLs (Google avatar, posters) are left alone. */
export async function removeProfileImage(url: string | null | undefined) {
  if (!url) return
  const marker = `/storage/v1/object/public/${BUCKET}/`
  const at = url.indexOf(marker)
  if (at === -1) return
  await requireSupabase()
    .storage.from(BUCKET)
    .remove([decodeURIComponent(url.slice(at + marker.length))])
}
