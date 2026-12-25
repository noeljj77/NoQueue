/** The showcase as data: up to four named shelves of spines, and every way of rearranging them. */
import { cleanName } from '@/lib/names'
import type { Json } from '@/types/database'
import type { Visibility } from '@/types/media'
import { hueOf } from './color'

export const MAX_SHELVES = 4
export const MAX_SPINES = 24
export const MAX_NAME = 40
/** Finished titles needed before a showcase opens. */
export const UNLOCK_AT = 10
export const MIN_HEIGHT = 60
export const MAX_HEIGHT = 98

export type Lettering = 'both' | 'title' | 'original'

export interface Spine {
  /** The owner's library entry. For visitors, who aren't told it, the title's key. */
  entry: string
  key: string
  title: string
  originalTitle: string | null
  language: string | null
  posterUrl: string | null
  color: string
  /** Percent of the shelf's height. */
  height: number
  lettering: Lettering
  faceOut: boolean
  /** Known to the owner only. */
  visibility?: Visibility
  completed?: boolean
}

export interface ShelfOf {
  name: string
  spines: Spine[]
}

export interface Showcase {
  username: string
  displayName: string
  /** Known to the owner only. */
  linkEnabled?: boolean
  shelves: ShelfOf[]
}

/* ───────────────────────────── To and from the database ───────────────────────────── */

const text = (value: unknown): string | null => (typeof value === 'string' ? value : null)

function readSpine(raw: unknown): Spine[] {
  if (!raw || typeof raw !== 'object') return []
  const b = raw as Record<string, unknown>
  const title = text(b.title)
  const key = text(b.key)
  if (!title || !key) return []
  const lettering = text(b.lettering)
  const color = text(b.color)
  return [
    {
      entry: text(b.entry) ?? key,
      key,
      title,
      originalTitle: text(b.original_title) === title ? null : text(b.original_title),
      language: text(b.original_language),
      posterUrl: text(b.poster_url),
      // Straight into a style: only ever a colour.
      color: color && /^#[0-9a-f]{6}$/.test(color) ? color : '#3a2f26',
      height: Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Number(b.height) || 80)),
      lettering: lettering === 'title' || lettering === 'original' ? lettering : 'both',
      faceOut: b.face_out === true,
      ...(text(b.visibility) ? { visibility: text(b.visibility) as Visibility } : {}),
      ...(typeof b.completed === 'boolean' ? { completed: b.completed } : {}),
    },
  ]
}

/** What get_showcase answered, or null when there's nothing to show. */
export function readShowcase(raw: Json | null): Showcase | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const username = text(raw.username)
  if (!username || !Array.isArray(raw.shelves)) return null
  return {
    username,
    displayName: text(raw.display_name) ?? username,
    ...(typeof raw.link_enabled === 'boolean' ? { linkEnabled: raw.link_enabled } : {}),
    shelves: raw.shelves.flatMap((shelf) =>
      shelf && typeof shelf === 'object' && !Array.isArray(shelf)
        ? [
            {
              name: text(shelf.name) ?? 'Shelf',
              spines: Array.isArray(shelf.spines) ? shelf.spines.flatMap(readSpine) : [],
            },
          ]
        : [],
    ),
  }
}

export const writeShelves = (shelves: ShelfOf[]): Json =>
  shelves.map((shelf) => ({
    name: cleanName(shelf.name).slice(0, MAX_NAME) || 'Shelf',
    spines: shelf.spines.map((s) => ({
      entry: s.entry,
      color: s.color,
      height: s.height,
      lettering: s.lettering,
      face_out: s.faceOut,
    })),
  }))

/* ───────────────────────────── Rearranging ───────────────────────────── */

/** Uneven on purpose, and the same every time for the same title. */
export function heightFor(id: string): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 9973
  return 68 + (hash % 30)
}

export function find(shelves: ShelfOf[], entry: string) {
  for (const [shelf, { spines }] of shelves.entries()) {
    const index = spines.findIndex((s) => s.entry === entry)
    const spine = spines[index]
    if (spine) return { shelf, index, spine }
  }
  return null
}

/** Moves a spine to a place on a shelf. A full shelf refuses newcomers. */
export function moveSpine(shelves: ShelfOf[], entry: string, shelf: number, index: number) {
  const from = find(shelves, entry)
  const target = shelves[shelf]
  if (!from || !target) return shelves
  if (from.shelf !== shelf && target.spines.length >= MAX_SPINES) return shelves
  const lifted = shelves.map((s) => ({ ...s, spines: s.spines.filter((b) => b.entry !== entry) }))
  const spines = lifted[shelf]?.spines ?? []
  const at = Math.max(0, Math.min(index, spines.length))
  if (from.shelf === shelf && at === from.index) return shelves
  return lifted.map((s, i) =>
    i === shelf ? { ...s, spines: [...spines.slice(0, at), from.spine, ...spines.slice(at)] } : s,
  )
}

/** One place along, on its own shelf. */
export function nudge(shelves: ShelfOf[], entry: string, step: -1 | 1) {
  const at = find(shelves, entry)
  if (!at) return shelves
  const next = at.index + step
  if (next < 0 || next >= (shelves[at.shelf]?.spines.length ?? 0)) return shelves
  return moveSpine(shelves, entry, at.shelf, next)
}

export const editSpine = (shelves: ShelfOf[], entry: string, change: Partial<Spine>) =>
  shelves.map((s) => ({
    ...s,
    spines: s.spines.map((b) => (b.entry === entry ? { ...b, ...change, entry } : b)),
  }))

export const removeSpine = (shelves: ShelfOf[], entry: string) =>
  shelves.map((s) => ({ ...s, spines: s.spines.filter((b) => b.entry !== entry) }))

/** Adds to a shelf, then to the others, until they're full. Never the same title twice. */
export function addSpines(shelves: ShelfOf[], shelf: number, spines: Spine[]) {
  const queue = spines.filter((s) => !find(shelves, s.entry))
  const order = [shelf, ...shelves.map((_, i) => i).filter((i) => i !== shelf)]
  const result = shelves.map((s) => ({ ...s, spines: [...s.spines] }))
  for (const i of order) {
    const row = result[i]
    if (row) row.spines.push(...queue.splice(0, Math.max(0, MAX_SPINES - row.spines.length)))
  }
  return result
}

export const addShelf = (shelves: ShelfOf[], name: string) =>
  shelves.length >= MAX_SHELVES ? shelves : [...shelves, { name, spines: [] }]

export const removeShelf = (shelves: ShelfOf[], shelf: number) =>
  shelves.length <= 1 ? shelves : shelves.filter((_, i) => i !== shelf)

export const renameShelf = (shelves: ShelfOf[], shelf: number, name: string) =>
  shelves.map((s, i) => (i === shelf ? { ...s, name: name.slice(0, MAX_NAME) } : s))

export type Order = 'colour' | 'language' | 'title'

/** Puts each shelf in order, leaving titles on the shelf they're on. */
export function arrange(shelves: ShelfOf[], order: Order): ShelfOf[] {
  const byTitle = (a: Spine, b: Spine) => a.title.localeCompare(b.title)
  const compare = {
    colour: (a: Spine, b: Spine) => hueOf(a.color) - hueOf(b.color) || byTitle(a, b),
    language: (a: Spine, b: Spine) =>
      (a.language ?? 'zzz').localeCompare(b.language ?? 'zzz') || byTitle(a, b),
    title: byTitle,
  }[order]
  return shelves.map((s) => ({ ...s, spines: [...s.spines].sort(compare) }))
}

/** Titles visitors won't see yet: everything that isn't Public. */
export const hiddenFromLink = (shelves: ShelfOf[]) =>
  shelves.flatMap((s) => s.spines).filter((s) => s.completed !== false && s.visibility !== 'public')

/** What a follower, or anyone signed in, would see of it. For the owner's preview. */
export function asSeenBy(showcase: Showcase, audience: 'follower' | 'visitor'): Showcase | null {
  const shelves = showcase.shelves
    .map((s) => ({
      ...s,
      spines: s.spines.filter(
        (b) =>
          b.completed !== false &&
          (b.visibility === 'public' || (audience === 'follower' && b.visibility === 'followers')),
      ),
    }))
    .filter((s) => s.spines.length > 0)
  return shelves.length > 0 ? { ...showcase, shelves } : null
}
