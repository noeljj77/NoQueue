/** Taking your data away, and deleting it. */
import { FunctionsHttpError } from '@supabase/supabase-js'
import { errorResponseSchema } from '@catalog/contract'
import { fetchAll } from '@/lib/fetchAll'
import { requireSupabase } from '@/lib/supabase'

/** Everything the account owns, as stored. */
export async function exportEverything(userId: string) {
  const db = requireSupabase()
  const one = async <T>(query: PromiseLike<{ data: T; error: { message: string } | null }>) => {
    const { data, error } = await query
    if (error) throw new Error(error.message)
    return data
  }
  return {
    profile: await one(db.from('profiles').select('*').eq('id', userId).single()),
    settings: await one(db.from('user_preferences').select('*').eq('user_id', userId).single()),
    library: await fetchAll((from, to) =>
      db
        .from('library_entries')
        .select(
          '*, title:media_items ( title, original_title, kind, category, release_year, media_sources ( provider, provider_item_id, provider_media_type ) )',
        )
        .eq('user_id', userId)
        .order('id')
        .range(from, to),
    ),
    viewings: await fetchAll((from, to) =>
      db.from('watch_events').select('*').eq('user_id', userId).order('id').range(from, to),
    ),
    episodes: await fetchAll((from, to) =>
      db.from('episode_progress').select('*').eq('user_id', userId).order('id').range(from, to),
    ),
    collections: await one(
      db
        .from('custom_collections')
        .select('*, items:collection_items ( position, title:media_items ( title ) )')
        .eq('user_id', userId),
    ),
    topTen: await one(
      db.from('profile_favorites').select('*').eq('user_id', userId).order('position'),
    ),
    showcase: await one(
      db.from('showcase_spines').select('*').eq('user_id', userId).order('shelf').order('position'),
    ),
    following: await one(db.from('follows').select('*').eq('follower_id', userId)),
  }
}

export async function deleteAccount(confirm: string) {
  const { error } = await requireSupabase().functions.invoke('delete-account', {
    body: { confirm },
  })
  if (!error) return
  if (error instanceof FunctionsHttpError) {
    const body: unknown = await (error.context as Response).json().catch(() => null)
    const parsed = errorResponseSchema.safeParse(body)
    if (parsed.success) throw new Error(parsed.data.error.message)
  }
  throw new Error('Couldn’t delete your account just now. Nothing more was removed; try again.')
}
