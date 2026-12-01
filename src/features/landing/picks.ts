/**
 * What a signed-out visitor marked as seen on the landing page. Kept in the
 * browser until they sign in, then added to their library (see PickImport).
 */
import { shelfTitles, type ShelfTitle } from './shelfTitles'

const KEY = 'noqueue-picks'

/** Only titles on the shelf: whatever else is stored there is ignored. */
export function loadPicks(): ShelfTitle[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(stored) ? shelfTitles.filter((t) => stored.includes(t.id)) : []
  } catch {
    return []
  }
}

export function savePicks(ids: Iterable<string>) {
  try {
    const list = [...ids]
    if (list.length > 0) localStorage.setItem(KEY, JSON.stringify(list))
    else localStorage.removeItem(KEY)
  } catch {
    // No storage: the shelf still works, it just isn't kept.
  }
}

export interface ImportResult {
  added: string[]
  failed: string[]
}

/** Adds each pick, forgetting it once it's safely in the library. One failure doesn't stop the rest. */
export async function importPicks(
  add: (title: ShelfTitle) => Promise<'added' | 'already there'>,
): Promise<ImportResult> {
  const result: ImportResult = { added: [], failed: [] }
  for (const pick of loadPicks()) {
    try {
      if ((await add(pick)) === 'added') result.added.push(pick.title)
      savePicks(
        loadPicks()
          .map((t) => t.id)
          .filter((id) => id !== pick.id),
      )
    } catch {
      result.failed.push(pick.title)
    }
  }
  return result
}
