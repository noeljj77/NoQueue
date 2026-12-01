/**
 * Profile layout: which sections show, in what order, and which stats are
 * shared. Mirrors the allowlist enforced by `profile_layout_is_valid` in the
 * database, so anything saved from here is accepted there.
 */
import type { CSSProperties } from 'react'
import type { Json } from '@/types/database'

export const SECTION_IDS = [
  'hero',
  'showcase',
  'top10',
  'currently_watching',
  'recently_completed',
  'favourite_anime',
  'favourite_movies',
  'collections',
  'stats',
] as const
export type SectionId = (typeof SECTION_IDS)[number]

export const SECTION_LABELS: Record<SectionId, string> = {
  hero: 'Header',
  showcase: 'Showcase',
  top10: 'Top 10',
  currently_watching: 'Currently watching',
  recently_completed: 'Library',
  favourite_anime: 'Favourite anime',
  favourite_movies: 'Favourite films',
  collections: 'Collections',
  stats: 'Statistics',
}

export const STAT_KEYS = ['titles', 'completed', 'episodes', 'films', 'hours'] as const
export type StatKey = (typeof STAT_KEYS)[number]

export const STAT_LABELS: Record<StatKey, string> = {
  titles: 'Titles tracked',
  completed: 'Completed',
  episodes: 'Episodes watched',
  films: 'Films completed',
  hours: 'Hours watched (estimate)',
}

export interface ProfileLayout {
  /** Every section exactly once, in display order. */
  sections: SectionId[]
  hidden: SectionId[]
  stats: StatKey[]
  posterWall: boolean
}

const isSection = (value: unknown): value is SectionId =>
  typeof value === 'string' && (SECTION_IDS as readonly string[]).includes(value)
const isStat = (value: unknown): value is StatKey =>
  typeof value === 'string' && (STAT_KEYS as readonly string[]).includes(value)

const unique = <T>(items: T[]) => [...new Set(items)]

/** Reads whatever is stored, dropping unknown values and appending missing sections. */
export function readLayout(raw: Json | null | undefined): ProfileLayout {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const list = (key: string) => {
    const value = obj[key]
    return Array.isArray(value) ? value : []
  }
  const stored = unique(list('sections').filter(isSection))
  // Layouts saved before showcases existed show it first.
  if (stored.length > 0 && !stored.includes('showcase'))
    stored.splice(stored[0] === 'hero' ? 1 : 0, 0, 'showcase')
  return {
    sections: [...stored, ...SECTION_IDS.filter((id) => !stored.includes(id))],
    hidden: unique(list('hidden').filter(isSection)),
    stats: unique(
      Array.isArray(obj.stats)
        ? obj.stats.filter(isStat)
        : ['titles', 'completed', 'episodes', 'films'],
    ) as StatKey[],
    posterWall: obj.poster_wall === true,
  }
}

export function writeLayout(layout: ProfileLayout): { [key: string]: Json } {
  return {
    sections: unique(layout.sections),
    hidden: unique(layout.hidden),
    stats: unique(layout.stats),
    poster_wall: layout.posterWall,
  }
}

/** Moves one item a step up (-1) or down (+1); out-of-range moves are no-ops. */
export function moveItem<T>(items: T[], index: number, step: -1 | 1): T[] {
  const target = index + step
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items
  const next = [...items]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item as T)
  return next
}

/* ───────────────────────────── Accent themes ───────────────────────────── */

export const ACCENTS = ['amber', 'marquee', 'sage', 'steel', 'plum'] as const
export type Accent = (typeof ACCENTS)[number]

/** Curated palette only. Light enough on both themes for dark ink text on top. */
export const ACCENT_COLORS: Record<Accent, { label: string; color: string }> = {
  amber: { label: 'Tungsten amber', color: 'oklch(0.8 0.145 72)' },
  marquee: { label: 'Marquee red', color: 'oklch(0.72 0.16 22)' },
  sage: { label: 'Sage', color: 'oklch(0.78 0.11 150)' },
  steel: { label: 'Steel blue', color: 'oklch(0.76 0.09 240)' },
  plum: { label: 'Plum', color: 'oklch(0.74 0.12 320)' },
}

export function accentStyle(accent: string | null | undefined): CSSProperties {
  const entry =
    ACCENT_COLORS[
      (ACCENTS as readonly string[]).includes(accent ?? '') ? (accent as Accent) : 'amber'
    ]
  return { ['--primary' as string]: entry.color, ['--ring' as string]: entry.color }
}
